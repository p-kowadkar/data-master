#include "TurningArchive.h"
#include "AtlasFolio.h"
#include "Aqueduct.h"
#include "TrapVault.h"
#include "EmberStreet.h"
#include "AIAtlasCharacter.h"
#include "AIAtlas.h"
#include "BellJournal.h"
#include "StreetStory.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Camera/PlayerCameraManager.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundWave.h"

namespace AtlasTrial
{
constexpr const TCHAR* Names[] = {TEXT("Bell Well"),TEXT("The Turning Archive"),TEXT("Loop workshop"),
	TEXT("Split prism"),TEXT("Sentinel ring"),TEXT("Ward bench"),TEXT("Aqueduct bank"),TEXT("Vault threshold"),TEXT("Traptrix")};
}

FVector UTurningArchive::Center(int Room)
{
	static const FVector Centers[] = {{-286,0,0},{20000,0,0},{21100,-1640,0},{21100,1640,0},{22200,0,0},{23900,0,0},{42000,0,0},{46600,0,0},{64000,0,0}};
	return Centers[Room];
}

FArchiveSave& UTurningArchive::State() const { return Journal->Page->Archive; }
bool UTurningArchive::Inside() const { return Hero->GetActorLocation().X>14000; }

bool UTurningArchive::AtSeal() const
{
	return (State().Clears & AtlasTrial::Bit(AtlasTrial::Ring)) &&
		FVector::Dist2D(Hero->GetActorLocation(),Center(AtlasTrial::Ring)+FVector(0,385,0))<175;
}

int UTurningArchive::RoomAtPlayer() const
{
	for (int I=AtlasTrial::Landing; I<=AtlasTrial::Ward; ++I)
		if (FVector::Dist2D(Hero->GetActorLocation(),Center(I))<410) return I;
	return -1;
}

void UTurningArchive::Start(AAIAtlasCharacter* Player,USoundWave* Bell)
{
	Hero = Player;
	Chime = Bell;
	Journal = GetWorld()->GetGameInstance()->GetSubsystem<UBellJournal>();
	Journal->Load();
	Ticker = FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateUObject(this,&UTurningArchive::Poll));
	auto& S = State();
	if (S.Pending!=-1 || S.Here!=AtlasTrial::Town || (S.Restored && S.From==AtlasTrial::Arena))
	{
		Destination = S.Pending!=-1 ? S.Pending : S.Here;
		if (Destination) Build();
		if (Destination>=AtlasTrial::Bank) Hero->Waterway->Prepare();
		if (Destination==AtlasTrial::Arena) Hero->VaultFight->Prepare();
		Arrive();
	}
}

void UTurningArchive::EndPlay(const EEndPlayReason::Type Reason)
{
	FTSTicker::GetCoreTicker().RemoveTicker(Ticker);
	if (Sheet) Close();
	if (IsValid(Stage)) Stage->Destroy();
	Super::EndPlay(Reason);
}

void UTurningArchive::Sound(float Pitch)
{
	if (Chime) UGameplayStatics::PlaySound2D(this,Chime,.26f*UAtlasFolio::Effects(this),Pitch);
}

void UTurningArchive::Tell(FString Line,float Duration)
{
	Message = MoveTemp(Line);
	Left = Duration;
}

bool UTurningArchive::Store()
{
#if !UE_BUILD_SHIPPING
	if (SimulateSaveFailure) { Unsaved = true; return false; }
#endif
	Unsaved = !Journal->Write();
	return !Unsaved;
}

bool UTurningArchive::Travel(int To,bool Rotate)
{
	if (Moving || Editing()) return false;
	auto& S = State();
	if (To && !Stage) Build();
	if (To>=AtlasTrial::Bank) Hero->Waterway->Prepare();
	if (To==AtlasTrial::Arena) Hero->VaultFight->Prepare();
	Playback = 0;
	S.From = S.Here;
	S.Pending = To;
	// Never start a compulsory turn without a durable destination and the failed draft.
	if (!Store() && Rotate)
	{
		S.Pending = -1;
		Tell(TEXT("Could not save the turn. Stay here or use the lift."));
		return false;
	}
	Destination = To;
	Moving = Hero->bInTransit = true;
	Rotating = Rotate && !S.Reduced;
	Turn = 0;
	Hero->StopJumping();
	Hero->SprintOff();
	Hero->FocusOff();
	Hero->GetCharacterMovement()->StopMovementImmediately();
	Hero->GetCharacterMovement()->DisableMovement();
	if (auto* PC = Cast<APlayerController>(Hero->GetController()))
	{
		PC->FlushPressedKeys();
		if (!Rotating && PC->PlayerCameraManager)
			PC->PlayerCameraManager->StartCameraFade(0,1,.25f,FLinearColor::Black,false,true);
	}
	Sound(AtlasTrial::Voices[To]);
	UE_LOG(LogAIAtlas,Display,TEXT("M4_DEPART from=%d pending=%d rotate=%d sequence=%d"),S.From,To,Rotating,Journal->Page->Sequence);
	return true;
}

bool UTurningArchive::SafeMove(int To)
{
#if !UE_BUILD_SHIPPING
	if (SimulateMissing && To>AtlasTrial::Landing) return false;
#endif
	FHitResult Ground;
	const bool Inn=To==AtlasTrial::Town && State().Restored && State().From==AtlasTrial::Arena;
	const auto At = Inn ? FVector(-1050,249,0) : To==AtlasTrial::Arena ? Hero->VaultFight->Checkpoint() : Center(To);
	FCollisionQueryParams Query(SCENE_QUERY_STAT(ArchiveFloor),false,Hero);
	if (!GetWorld()->LineTraceSingleByChannel(Ground,At+FVector(0,0,65),At-FVector(0,0,60),ECC_Pawn,Query) ||
		Ground.ImpactNormal.Z<.9) return false;
	const auto* Capsule = Hero->GetCapsuleComponent();
	const auto Spawn = Ground.ImpactPoint + FVector(0,0,Capsule->GetScaledCapsuleHalfHeight()+3);
	if (GetWorld()->OverlapBlockingTestByChannel(Spawn,FQuat::Identity,ECC_Pawn,Capsule->GetCollisionShape(),Query)) return false;
	Hero->GetCharacterMovement()->StopMovementImmediately();
	if (!Hero->SetActorLocationAndRotation(Spawn,FRotator::ZeroRotator,false,nullptr,ETeleportType::TeleportPhysics)) return false;
	Hero->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
	if (auto* PC = Cast<APlayerController>(Hero->GetController())) PC->SetControlRotation(FRotator(-10,Inn ? 90 : 0,0));
	return true;
}

void UTurningArchive::Arrive()
{
	using namespace AtlasTrial;
	auto& S = State();
	int To = Destination;
	if (!SafeMove(To))
	{
		To = Stage && SafeMove(Landing) ? Landing : Town;
		if (To==Town && !SafeMove(Town))
		{
			Hero->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
			Moving = Hero->bInTransit = false;
			if (auto* Cam = UGameplayStatics::GetPlayerCameraManager(this,0)) Cam->StopCameraFade();
			Tell(TEXT("Lift unavailable. Your last safe stop is saved."));
			return;
		}
	}
	if (!Rotating && Moving)
		if (auto* Cam = UGameplayStatics::GetPlayerCameraManager(this,0))
			Cam->StartCameraFade(1,0,.25f,FLinearColor::Black);
	Moving = Rotating = Hero->bInTransit = false;
	if (Stage)
	{
		Stage->SetActorHiddenInGame(To==Town || To>=Bank);
		Node("Dial")->SetRelativeRotation(FRotator::ZeroRotator);
	}
	Hero->Waterway->Arrived(To);
	Hero->VaultFight->Arrived(To);
	if (To==Town && S.Restored) Hero->StreetScene->Homecoming();
	if (To!=Destination) Tell(TEXT("Path blocked. The lift found safe ground."));
	else if (To==Landing) Tell(TEXT("Left   Loops      /      Ahead   Trial      /      Right   Prism"),7);
	else if (To==S.Remedy && To) Tell(PreviousText(),8);
	else if (To==Town && S.Restored) Left=0;
	else Tell(Names[To]);
	if (S.Pending!=-1 || S.Here!=To)
	{
		S.Here = To;
		S.Pending = -1;
		Store();
	}
	UE_LOG(LogAIAtlas,Display,TEXT("M4_ARRIVE requested=%d here=%d pending=%d clears=%d retry=%d sequence=%d"),
		Destination,S.Here,S.Pending,S.Clears,S.Variant,Journal->Page->Sequence);
	Destination = -1;
}

void UTurningArchive::Lift()
{
	if (Hero->VaultFight->Active()) Travel(AtlasTrial::VaultGate);
	else if (Hero->Waterway->Active()) Travel(AtlasTrial::Ring);
	else if (Inside()) Travel(RoomAtPlayer()==AtlasTrial::Landing ? AtlasTrial::Town : AtlasTrial::Landing);
	else if (Hero->AtWell() && (Journal->Page->StreetFlags & Street::Visited)) Travel(AtlasTrial::Landing);
}

bool UTurningArchive::Interact()
{
	if (!Inside()) return false;
	if (Hero->Waterway->Active()) { Hero->Waterway->Use(); return true; }
	if (AtSeal() && Hero->GetCharacterMovement()->IsMovingOnGround()) { Travel(AtlasTrial::Bank); return true; }
	int At = RoomAtPlayer();
	if (At==AtlasTrial::Landing) Lift();
	else if (At>0 && Hero->GetCharacterMovement()->IsMovingOnGround()) Open(At);
	return true;
}

void UTurningArchive::ReturnFromFall()
{
	Destination = State().Here;
	Arrive();
	Tell(TEXT("Back on solid ground. Your spells are safe."));
}

void UTurningArchive::Advance(float Dt)
{
	Left -= Dt;
	if (Moving)
	{
		Turn += Dt;
		if (Rotating)
		{
			Animate(Dt);
			const float Observe = .25f * ShowTrace.Emitted;
			float T = FMath::SmoothStep(Observe,Observe+1.05f,Turn);
			Node("Dial")->SetRelativeRotation(FRotator(0,(Destination==AtlasTrial::Loops ? -180 : 180)*T,0));
		}
		if (Turn>(Rotating ? .25f*ShowTrace.Emitted+1.05f : .3f)) Arrive();
		return;
	}
	if (!Inside()) return;
	if (Hero->Waterway->Active()) { Hero->Waterway->Advance(Dt); return; }
	if (Hero->GetActorLocation().Z < -160) { ReturnFromFall(); return; }
	const int At = RoomAtPlayer();
	if (At>0 && At!=State().Here && !Hero->Busy() && Hero->GetCharacterMovement()->IsMovingOnGround())
	{
		State().Here = At;
		Store();
		Sound(AtlasTrial::Voices[At]);
		Left = 0;
	}
	Animate(Dt);
}

FString UTurningArchive::Caption() const
{
	if (Moving && Destination==AtlasTrial::Arena && State().BadPair>=0)
		return TEXT("Forecast missed. Return to the ward bench and inspect the pair.");
	if (Moving && Rotating) return PreviousText();
	if (Moving) return FString::Printf(TEXT("To   /   %s"),AtlasTrial::Names[Destination]);
	if (Hero->Waterway->Active()) return Hero->Waterway->Caption();
	if (Left>0) return Message;
	if (Unsaved) return TEXT("Journal unavailable   /   Changes are temporary");
	if (Inside())
	{
		const int At=RoomAtPlayer();
		if (State().Remedy && At==State().Remedy) return PreviousText();
		if (At==AtlasTrial::Loops) return TEXT("Spark each clapper    /    LMB or RT");
		if (At==AtlasTrial::Prism) return TEXT("Cross the strip    /    Walk at 4, jump at 5 and 6");
		if (At==AtlasTrial::Ring) return State().Clears & AtlasTrial::Bit(At) ?
			TEXT("Right of the sentinel    /    Step onto the blue arch to enter the aqueduct") :
			TEXT("Past the star    /    Ward bench");
	}
	return {};
}

FString UTurningArchive::Cue() const
{
	using namespace AtlasTrial;
	if (Moving || !Journal) return {};
	if (Hero->Waterway->Active()) return Hero->Waterway->Cue();
	if (AtSeal()) return TEXT("X  /  West    Enter the aqueduct");
	if (!Inside())
		return Hero->AtWell() && (Journal->Page->StreetFlags & Street::Visited) ?
			TEXT("E  /  RB    Descend to the Archive         F    Speak") : FString();
	int At = RoomAtPlayer();
	if (Hero->Focusing() || At<0)
	{
		double Best = .65;
		int Point = 0;
		const auto Aim = Hero->GetControlRotation().Vector().GetSafeNormal2D();
		for (int I=Landing; I<=Ward; ++I)
		{
			if (I==At) continue;
			const auto Delta = Center(I)-Hero->GetActorLocation();
			const double Score = Aim.Dot(Delta.GetSafeNormal2D())-.00003*Delta.Size2D();
			if (Score>Best) { Best=Score; Point=I; }
		}
		if (Point) return FString::Printf(TEXT("%s      /      E   Lift"),Names[Point]);
	}
	if (At==Landing) return TEXT("The Turning Archive      /      E  or  X    Return to the well");
	if (At<0) return TEXT("E  /  RB    Lift to landing");
	const bool Clear = State().Clears & Bit(At);
	const TCHAR* Mark = Clear ? (At==Ring ? TEXT("Aqueduct open") : At==Ward ? TEXT("Read") : TEXT("Bridge open")) : TEXT("");
	return FString::Printf(TEXT("X  /  West    %s     %s        E   Lift"),Names[At],Mark);
}
