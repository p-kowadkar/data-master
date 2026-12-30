#include "TrapVault.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Aqueduct.h"
#include "BellJournal.h"
#include "BellWorkshop.h"
#include "TurningArchive.h"
#include "Components/BoxComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

void UTrapVault::Start(AAIAtlasCharacter* Pawn)
{
	Hero=Pawn;
	Field=Pawn->Waterway;
}

FArchiveSave& UTrapVault::Page() const { return Field->State(); }
bool UTrapVault::Active() const { return Hero && Hero->GetActorLocation().X>57000; }
USceneComponent* UTrapVault::Node(FName Key) const { return Parts.FindChecked(Key).Get(); }
double UTrapVault::Pivot() const { return Page().Beat>=Vault::Bench ? 3970 : 2080; }
FVector UTrapVault::Anchor(int Side) const { return {1210,Side ? 735. : -735.,129}; }

void UTrapVault::EndPlay(const EEndPlayReason::Type Reason)
{
	if (IsValid(Stage)) Stage->Destroy();
	Super::EndPlay(Reason);
}

void UTrapVault::Say(const FString& Line,float For)
{
	LineText=Line;
	Notice=For;
}

void UTrapVault::Save()
{
	Field->Save();
	if (Field->Unsaved) Say(TEXT("Journal unavailable. Progress is temporary."),6);
}

void UTrapVault::Enter()
{
	auto& S=Page();
	if (!S.ReachedVault || !(S.Clears & AtlasTrial::Bit(AtlasTrial::Ring))) return;
	if (S.Beat==Vault::Victory)
	{
		S.Rematch=true;
		S.Beat=Vault::Swing;
		S.Anchors=S.Forecasts=0;
		S.Pair=7;
	}
	Hero->Hall->Travel(AtlasTrial::Arena);
}

FVector UTrapVault::Checkpoint() const
{
	const int Beat=Page().Beat;
	return UTurningArchive::Center(AtlasTrial::Arena)+FVector(Beat>=Vault::LastSwing ? 3110 : Beat>=Vault::Bench ? 1370 : 0,0,0);
}

void UTrapVault::Prepare()
{
	if (!Stage) Build();
	Layout();
}

void UTrapVault::Arrived(int Room)
{
	if (Stage) Stage->SetActorHiddenInGame(Room!=AtlasTrial::Arena);
	if (Room!=AtlasTrial::Arena) return;
	Notice=0;
	Blows=0;
	Meter={};
	ResetBeat();
	if (Page().Beat==Vault::Swing && Page().Courier() && !Warned)
	{
		Warned=true;
		++Warnings;
		Duration+=1.2f;
		Field->Bell({0,300,141},1.96f);
		Say(TEXT("Courier    Chain on your left! Get behind a column."),1.2f);
		UE_LOG(LogAIAtlas,Display,TEXT("M6_COURIER extra=1.2"));
	}
	UE_LOG(LogAIAtlas,Display,TEXT("M6_LOAD beat=%d anchors=%d tests=%d won=%d mirror=%d"),
		Page().Beat,Page().Anchors,Page().Forecasts,Page().Restored,Page().Rematch);
}

void UTrapVault::ResetBeat()
{
	using namespace Vault;
	Time=Timer=Shock=0;
	Passed=0;
	Action=Move::Wind;
	Duration=Page().Beat==LastSwing ? 2.1f : 2.8f;
	LastRatchet=-1;
	Contact=Evaded=false;
	Field->Water.Sluice=false;
	Field->Left=0;
	if (auto* Book=Field->Book()) Book->CancelFieldEcho();
	const int Count=Page().Beat==Chains ? Swarm(Page().Rematch) : 0;
	for (int I=0; I<Flood::Imps; ++I)
	{
		auto& E=Field->Enemies[I];
		E={};
		E.At=E.Home=FVector(1090+I*75,(I-(Count-1)*.5)*285,0);
		E.Body.Health=I<Count ? 3 : 0;
	}
	Field->Animate(0);
	Layout();
	Pose();
	if (Count) UE_LOG(LogAIAtlas,Display,TEXT("M6_SWARM count=%d"),Count);
}

void UTrapVault::Change(int Next)
{
	Page().Beat=Next;
	ResetBeat();
	Save();
	UE_LOG(LogAIAtlas,Display,TEXT("M6_BEAT phase=%d saved=%d"),Next,!Field->Unsaved);
}

void UTrapVault::Retry(const TCHAR* Why)
{
	++Falls;
	UE_LOG(LogAIAtlas,Display,TEXT("M6_RETRY reason=%s beat=%d tests=%d anchors=%d"),Why,Page().Beat,Page().Forecasts,Page().Anchors);
	Hero->Hall->Travel(AtlasTrial::Arena);
}

void UTrapVault::Advance(float Dt)
{
	using namespace Vault;
	auto& S=Page();
	const auto P=Field->Player();
	Time+=Dt;
	Notice-=Dt;
	Shock=FMath::Max(0.f,Shock-Dt);
	if ((P.Z<-148 || Field->Health<=0) && !Hero->Busy())
	{
		Retry(P.Z<-148 ? TEXT("fall") : TEXT("combat"));
		return;
	}
	if (S.Beat==Vault::Swing || S.Beat==LastSwing)
	{
		Swing(Dt*(S.Reduced ? .65f : 1.f));
	}
	else if (S.Beat==Crossing && Hero->GetCharacterMovement()->IsMovingOnGround() && !Hero->Busy())
	{
		switch (Footing(P.X,P.Y,Passed,S.Rematch))
		{
		case Fault:
			Field->Bell(P,.43f);
			Retry(TEXT("footing"));
			return;
		case Vault::Advance:
			++Passed;
			Field->Bell(P,1.06f+.16f*Passed);
			UE_LOG(LogAIAtlas,Display,TEXT("M6_FOOT row=%d lane=%d"),Passed,FMath::RoundToInt(P.Y/Pitch));
			break;
		case Finish:
			Change(LastSwing);
			break;
		default: break;
		}
	}
	Pose();
}

void UTrapVault::Use()
{
	using namespace Vault;
	if (!Hero->GetCharacterMovement()->IsMovingOnGround()) return;
	const auto P=Field->Player();
	auto& S=Page();
	if (S.Beat==Victory) { Hero->Hall->Travel(AtlasTrial::Town); return; }
	if (S.Beat==Bench && FVector::Dist2D(P,FVector(1390,0,0))<360)
	{
		Hero->Hall->Open(AtlasTrial::Ward);
		return;
	}
	if (S.Beat==Chains)
	{
		int Side=P.Y>0;
		if (FVector::Dist2D(P,Anchor(Side))<218) { Break(Side); return; }
	}
	Say(Cue());
}

void UTrapVault::Forecast(bool Trap)
{
	auto* H=Hero->Hall.Get();
	auto& S=Page();
	if (S.Beat!=Vault::Bench || !H->Editing() || H->Job || !H->Trained) return;
	const int Pair=S.Pair;
	const int Wrong=Vault::Miss(H->Model,Pair,Trap);
	const auto Before=S;
	S.Pair=Vault::NextPair(Pair);
	S.BadPair=Wrong;
	if (Wrong<0) ++S.Forecasts;
	const bool PassedBoth=S.Forecasts==2;
	if (PassedBoth)
	{
		S.Clears|=AtlasTrial::Bit(AtlasTrial::Ward);
		S.Beat=Vault::Crossing;
	}
	if (!H->Store())
	{
		S=Before;
		H->Problem=true;
		H->Feedback=TEXT("Cannot save the forecast. Stay here and retry or leave.");
		return;
	}
	UE_LOG(LogAIAtlas,Display,TEXT("M6_FORECAST pair=%d score=%.3f choice=%d truth=%d miss=%d passed=%d"),
		Pair,H->Model.Score[Pair],Trap,AtlasTrial::Readings[Pair].Trap,Wrong,S.Forecasts);
	if (Wrong>=0)
	{
		H->Close(false);
		H->ShowTrace={};
		H->Travel(AtlasTrial::Arena,true);
	}
	else if (PassedBoth)
	{
		H->Close(false);
		ResetBeat();
		Say(TEXT("Ward attuned. Follow matching gems across all three rows."));
	}
	else
	{
		H->Problem=false;
		H->Feedback=TEXT("First forecast held. Read this new pair before you commit again.");
	}
}

FString UTrapVault::Caption() const
{
	using namespace Vault;
	const auto& S=Page();
	if (Field->Unsaved || Hero->Hall->Unsaved) return TEXT("Journal unavailable. Changes are temporary.");
	if (Notice>0) return LineText;
	if (S.Beat==Victory) return TEXT("The bell is yours. Inside the visor is Sage's seal.");
	if (S.Beat==Bench) return S.BadPair>=0 ? TEXT("Ward bench    Inspect the missed reading. Your broken chains stay broken.") :
		TEXT("The floor is splitting. Step to the blue lectern for two forecasts.");
	if (S.Beat==Crossing) return FString::Printf(TEXT("Fault    %d / 3 rows     Match the pair. Avoid split rims."),Passed);
	if (Field->Left>0) return Field->Message;
	if (S.Beat==Chains) return Pinned() ? TEXT("Swarm disrupted! Shoot the glowing chain anchors.") :
		TEXT("Two chains hold the shield. Reach their anchors or stagger the swarm.");
	if (Action==Move::Drop) return TEXT("The bell is falling. Ready your Spark.");
	if (Action==Move::Open) return TEXT("Now! Hit the fallen bell with Spark.");
	if (Action==Move::Sweep && !Contact) return TEXT("Watch the sweep marker. Dodge when it reaches the diamond.");
	if (Action==Move::Rest) return TEXT("The bell is coming back. Watch the floor.");
	return S.Beat==LastSwing ? TEXT("Final sweep    Dodge as the orange line reaches you.") :
		TEXT("Chain winding    Get behind a column, dodge or interrupt.");
}

FString UTrapVault::Cue() const
{
	using namespace Vault;
	const auto& S=Page();
	if (S.Beat==Victory) return TEXT("X  /  West    Ride the bell lift to the inn");
	if (S.Beat==Bench) return TEXT("X    Ward bench at the edge         G    Exit to aqueduct");
	if (S.Beat==Crossing) return TEXT("Both dark or both lit    /    Solid rim         G    Exit");
	if (S.Beat==Chains) return TEXT("X    Pull nearby anchor       R    Echo       G    Exit");
	if (Action==Move::Open) return TEXT("LMB  /  RT    Spark the bell");
	return S.Beat==LastSwing ? TEXT("Move + Ctrl  /  East    Dodge        G    Exit") :
		TEXT("Move + Ctrl    Dodge        F    Resonance        G    Exit");
}
