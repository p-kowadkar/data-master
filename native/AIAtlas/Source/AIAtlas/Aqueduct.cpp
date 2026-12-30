#include "Aqueduct.h"
#include "AtlasFolio.h"
#include "TrapVault.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "BellWorkshop.h"
#include "BellJournal.h"
#include "StreetStory.h"
#include "TurningArchive.h"
#include "Components/BoxComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundWave.h"

FArchiveSave& UAqueduct::State() const { return Journal->Page->Archive; }
UBellWorkshop* UAqueduct::Book() const { return Hero->GetController()->FindComponentByClass<UBellWorkshop>(); }
FVector UAqueduct::Origin() const { return UTurningArchive::Center(Hero->VaultFight->Active() ? AtlasTrial::Arena : AtlasTrial::Bank); }
FVector UAqueduct::Player() const { return Hero->GetActorLocation()-Origin(); }
bool UAqueduct::Active() const { return Stage && Player().X>-6000; }
int UAqueduct::Cages() const { return Row.Count(); }
USceneComponent* UAqueduct::Node(FName Name) const { return Groups.FindChecked(Name).Get(); }

void UAqueduct::Start(AAIAtlasCharacter* PlayerPawn,USoundWave* BellSound)
{
	Hero=PlayerPawn;
	Chime=BellSound;
	Journal=GetWorld()->GetGameInstance()->GetSubsystem<UBellJournal>();
	Journal->Load();
}

void UAqueduct::EndPlay(const EEndPlayReason::Type Reason)
{
	if (IsValid(Stage)) Stage->Destroy();
	Super::EndPlay(Reason);
}

void UAqueduct::Tell(FString Line,float Time)
{
	Message=MoveTemp(Line);
	Left=Time;
}

void UAqueduct::Bell(FVector At,float Pitch)
{
	if (Chime) UGameplayStatics::PlaySoundAtLocation(this,Chime,Origin()+At,.42f*UAtlasFolio::Effects(this),Pitch);
}

void UAqueduct::Save()
{
	Unsaved=!Journal->Write();
	if (Unsaved) UE_LOG(LogAIAtlas,Warning,TEXT("Aqueduct progress remains in memory"));
}

void UAqueduct::Prepare()
{
	if (!Stage) Build();
	Water.Sluice=!!(Journal->Page->StreetFlags & Street::Drain);
	ResetEncounter();
}

void UAqueduct::ResetEncounter()
{
	if (auto* W=Book()) W->CancelFieldEcho();
	Health=100;
	Hurt=0;
	Water.Left=0;
	Row={State().Released,0};
	Locked.Reset();
	Aborted=false;
	Chain={};
	for (auto& Timer : Flash) Timer=0;
	const FVector Home[]={{1110,0,0},{1230,-298,0},{1260,302,0},{2330,48,0}};
	for (int Id=0; Id<Flood::Imps; ++Id)
	{
		auto& E=Enemies[Id];
		E={};
		E.Home=E.At=Home[Id];
		E.Body.Guard=Id==3;
		if (E.Body.Guard) E.Body.Health=5;
	}
	Animate(0);
}

void UAqueduct::Arrived(int Room)
{
	if (!Stage) return;
	const bool Enter=Room>=AtlasTrial::Bank;
	Stage->SetActorHiddenInGame(!Enter);
	Node("Combat")->SetWorldLocation(Origin());
	if (!Enter)
	{
		if (auto* W=Book()) W->CancelFieldEcho();
		return;
	}
	Tell(Room==AtlasTrial::VaultGate ? TEXT("Vault threshold   /   The route is open.") :
		Water.Sluice ? TEXT("Your sluice flooded the second channel. Arc can reach the wheel.") :
		TEXT("Flooded aqueduct   /   Strike the water or climb the dry steps on the left."),5);
	UE_LOG(LogAIAtlas,Display,TEXT("M5_BANK room=%d sluice=%d wheel=%d released=%d vault=%d"),
		Room,Water.Sluice,State().Wheel,State().Released,State().ReachedVault);
}

FVector UAqueduct::AimAt(int Id) const
{
	return Id==Flood::Relay ? FVector(2460,410,140) : Enemies[Id].At+FVector(0,0,96);
}

FVector UAqueduct::CageAt(int Id) const
{
	return {3330+34*FMath::Sin(Clock*.95+Id), (Id-(Row.Count()-1)*.5)*168+91*FMath::Sin(Clock*.83),
		158+34*FMath::Sin(Clock*1.53+.8*Id)};
}

bool UAqueduct::Visible(FVector From,FVector To) const
{
	// Solid architecture blocks this channel. The small spell targets only block the aim ray.
	return !GetWorld()->LineTraceTestByChannel(Origin()+From,Origin()+To,ECC_Camera,
		FCollisionQueryParams(SCENE_QUERY_STAT(AqueductSight),false,Hero));
}

int UAqueduct::HitId(const FHitResult& Hit) const
{
	for (int I=0; I<Targets.Num(); ++I) if (Hit.GetComponent()==Targets[I]) return I;
	return -1;
}

bool UAqueduct::Targetable(const FHitResult& Hit) const
{
	if (!Active()) return false;
	if (HitId(Hit)>=0) return true;
	if (Hero->VaultFight->Active()) return Hero->VaultFight->Targetable(Hit);
	for (const auto& Box : Locks) if (Hit.GetComponent()==Box) return true;
	return false;
}

void UAqueduct::Power()
{
	if (State().Wheel) return;
	State().Wheel=true;
	Bell(AimAt(Flood::Relay),.67f);
	Tell(TEXT("Waterwheel turning   /   Line up the moving locks and cast Echo."),4);
	Save();
	UE_LOG(LogAIAtlas,Display,TEXT("M5_RELAY wheel=1"));
}

void UAqueduct::Use()
{
	if (Hero->VaultFight->Active()) { Hero->VaultFight->Use(); return; }
	const auto P=Player();
	if (P.Size2D()<295) { Hero->Recall(); return; }
	if (FVector::Dist(P,AimAt(Flood::Relay))<278 && !State().Wheel) { Power(); return; }
	if (P.X>4100)
	{
		if (P.X>4300 && FMath::Abs(P.Y)<420 && State().ReachedVault && Hero->GetCharacterMovement()->IsMovingOnGround())
			Hero->VaultFight->Enter();
		else Tell(TEXT("Step onto the seal beneath the violet arch."));
	}
	else if (State().Courier() && P.X>2840) Tell(TEXT("Courier    Listen for my whistle at the vault."));
	else Tell(Cue());
}

void UAqueduct::Chase(int Id,float Dt)
{
	auto& E=Enemies[Id];
	auto& B=E.Body;
	if (!B.Health) return;
	B.Tick(Dt);
	if (B.Stun>0) return;
	const auto P=Player();
	const auto ToPlayer=P-E.At;
	const bool Near=P.X>390 && P.X<3050 && P.Y>-580 && P.Z<240 && ToPlayer.Size2D()<825 &&
		Visible(AimAt(Id),P);
	if (B.Windup>0)
	{
		B.Windup=FMath::Max(0.f,B.Windup-Dt);
		if (B.Windup==0)
		{
			++Attacks;
			B.Recovery=1.95f;
			if (Near && !Hero->Busy() && Hurt<=0 && FVector::Dist2D(E.Target,P)<128 && P.Z<155)
			{
				Hurt=.72f;
				Health=FMath::Max(0,Health-(Id==3 ? 36 : 24));
				Tell(TEXT("Dodge out of the marked circle or jump before the strike."),1.5f);
				Bell(P,.49f);
			}
		}
		return;
	}
	if (Near) B.Alert=true;
	const bool Listening=B.Listen>0;
	if (!Near && !Listening) B.Alert=false;
	FVector Goal=Listening ? E.Noise : Near ? P : E.Home;
	Goal.Z=0;
	const FVector Heading=Goal-E.At;
	const bool Turn=Heading.Size2D()>6;
	if (Turn) E.Yaw=FMath::FixedTurn(E.Yaw,float(Heading.Rotation().Yaw),Dt*235.f);
	else if (!Near && !Listening) E.Yaw=FMath::FixedTurn(E.Yaw,180.f,Dt*110);
	if (B.Scatter>0) E.At+=E.Away*(Dt*314);
	else if (Near && !Listening && Heading.Size2D()<310 && B.Recovery<=0)
	{
		B.Windup=.93f+.07f*Id;
		E.Target={P.X,P.Y,0};
		Bell(E.At,1.51f);
	}
	else if (Turn && (!Near || Listening || Heading.Size2D()>183))
		E.At+=Heading.GetSafeNormal2D()*FMath::Min(Heading.Size2D(),Dt*(Listening ? 232. : 183.));
	E.At.X=FMath::Clamp(E.At.X,Id==3 ? 1820. : 540.,Id==3 ? 2830. : 1740.);
	E.At.Y=FMath::Clamp(E.At.Y,-410.,410.);
}

void UAqueduct::Advance(float Dt)
{
	using namespace AtlasTrial;
	Clock+=Dt;
	Left-=Dt;
	Hurt=FMath::Max(0.f,Hurt-Dt);
	RainCD=FMath::Max(0.f,RainCD-Dt);
	ArcCD=FMath::Max(0.f,ArcCD-Dt);
	Water.Left=FMath::Max(0.f,Water.Left-Dt);
	for (int I=0; I<Flood::Imps; ++I) Chase(I,Dt);
	if (Hero->VaultFight->Active())
	{
		Hero->VaultFight->Advance(Dt);
		Animate(Dt);
		return;
	}
	const auto P=Player();
	if ((P.Z<-185 || Health==0) && !Hero->Busy())
	{
		++Retries;
		UE_LOG(LogAIAtlas,Display,TEXT("M5_RECOVER hp=%d retries=%d released=%d clears=%d"),Health,Retries,Row.Wave,State().Clears);
		Hero->Hall->Travel(Bank);
		return;
	}
	if (P.X>4300 && P.X<4900 && FMath::Abs(P.Y)<420 && Hero->GetCharacterMovement()->IsMovingOnGround() &&
		State().Here!=VaultGate)
	{
		State().ReachedVault=true;
		State().Here=VaultGate;
		Save();
		Tell(State().Courier() ? TEXT("Vault threshold   /   The courier will warn you before the bell swings.") :
			TEXT("Vault threshold   /   The cage mechanism is still turning."),5);
		UE_LOG(LogAIAtlas,Display,TEXT("M5_THRESHOLD courier=%d saved=%d"),State().Courier(),!Unsaved);
	}
	if (P.X<275 && P.Size2D()<295 && State().Here==VaultGate)
	{
		State().Here=Bank;
		Save();
	}
	Animate(Dt);
}

FString UAqueduct::Caption() const
{
	if (Hero->VaultFight->Active()) return Hero->VaultFight->Caption();
	if (Unsaved) return TEXT("Journal unavailable   /   Changes are temporary");
	for (const auto& E : Enemies)
		if (E.Body.Windup>0 && FVector::Dist2D(Player(),E.Target)<128)
			return TEXT("Incoming strike    /    Jump or dodge out of the circle");
	if (Left>0) return Message;
	if (Player().X>4210) return TEXT("The vault   /   End of the aqueduct");
	if (Player().Y<-620) return TEXT("The high path   /   Follow the lanterns to the vault");
	if (Player().X<790) return TEXT("Dry path to the left    /    Aim for the flooded causeway to chain Arc");
	if (State().Courier()) return TEXT("Courier rescued   /   The violet arch leads to the vault");
	if (!State().Wheel) return TEXT("Shock the waterwheel relay or turn its crank by hand");
	return FString::Printf(TEXT("The wheel is turning   /   %d moving locks"),Cages());
}

FString UAqueduct::Cue() const
{
	if (Hero->VaultFight->Active()) return Hero->VaultFight->Cue();
	if (Player().Size2D()<230) return TEXT("X    Return to ring       G    Recall from anywhere");
	if (FVector::Dist(Player(),AimAt(Flood::Relay))<278 && !State().Wheel) return TEXT("X  /  West    Turn crank");
	if (Player().X>4100) return State().Restored ? TEXT("X    Revisit Traptrix       G    Ring") : TEXT("X    Enter vault       G    Ring");
	if (Player().X>1950 && State().Wheel && !State().Courier()) return TEXT("Tab    Edit loop       R    Echo the moving locks");
	if (Player().X>2840 && State().Courier()) return TEXT("X    Speak to courier");
	return {};
}
