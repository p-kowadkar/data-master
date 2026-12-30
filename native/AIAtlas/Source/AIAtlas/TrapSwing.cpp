#include "TrapVault.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Aqueduct.h"
#include "BellJournal.h"
#include "Components/BoxComponent.h"

bool UTrapVault::Pinned() const
{
	for (const auto& E:Field->Enemies)
		if (E.Body.Health>0 && E.Body.Stun<=0) return false;
	return true;
}

void UTrapVault::Break(int Side)
{
	auto& S=Page();
	if (S.Beat!=Vault::Chains || (S.Anchors & (1<<Side))) return;
	S.Anchors|=1<<Side;
	Field->Bell(Anchor(Side),.79f);
	UE_LOG(LogAIAtlas,Display,TEXT("M6_BREAK anchors=%d pinned=%d"),S.Anchors,Pinned());
	if (S.Anchors==Vault::Both)
	{
		Change(Vault::Bench);
		Say(TEXT("The shield is down. Find the ward bench at the edge."));
	}
	else
	{
		Save();
		Say(TEXT("One chain left. Pull the other anchor."));
	}
}

bool UTrapVault::Targetable(const FHitResult& Hit) const
{
	if (!Active() || !Hit.GetComponent()) return false;
	if (Hit.GetComponent()==BellBox) return true;
	return Anchors.Contains(Hit.GetComponent());
}

bool UTrapVault::Spark(const FHitResult& Hit)
{
	if (!Targetable(Hit)) return false;
	Meter.Earn(Vault::Charge::Spark);
	if (Hit.GetComponent()!=BellBox)
	{
		if (Pinned()) Break(Hit.GetComponent()==Anchors[1]);
		else Say(TEXT("Swarm shield. Pull by hand, shock the water or cast Echo."));
		return true;
	}
	if (Action!=Move::Open || (Page().Beat!=Vault::Swing && Page().Beat!=Vault::LastSwing))
	{
		Say(TEXT("A moving bell deflects Spark. Wait for the drop."),1);
		return true;
	}
	Notice=0;
	Field->Bell(BellAt(),1.4f);
	UE_LOG(LogAIAtlas,Display,TEXT("M6_COUNTER beat=%d firstPerson=%d"),Page().Beat,Hero->FirstPerson());
	if (Page().Beat==Vault::LastSwing)
	{
		const bool New=!Page().Restored;
		Page().Restored=true;
		Awards+=New ? 1 : 0;
		Change(Vault::Victory);
		UE_LOG(LogAIAtlas,Display,TEXT("M6_RESTORE new=%d saved=%d"),New,!Field->Unsaved);
	}
	else if (++Blows==2) Change(Vault::Chains);
	else
	{
		Action=Move::Rest;
		Timer=0;
		Say(TEXT("His grip slipped. Ring it once more."),1.2f);
	}
	return true;
}

void UTrapVault::Magic()
{
	if (Active()) Meter.Earn(Vault::Charge::Magic);
}

void UTrapVault::Resonate()
{
	if (Hero->Busy()) return;
	if (Page().Beat!=Vault::Swing || Action!=Move::Wind)
	{
		Say(TEXT("Resonance interrupts the opening wind-up only."),1);
		return;
	}
	if (!Meter.Spend())
	{
		Say(TEXT("Combine two actions. Defend, Spark the bell or cast Rain."),1.6f);
		return;
	}
	Shock=.56f;
	Field->Bell(Field->Player(),.66f);
	Counter();
	UE_LOG(LogAIAtlas,Display,TEXT("M6_INTERRUPT"));
}

void UTrapVault::Counter()
{
	DropStart=BellAt();
	Timer=0;
	Notice=0;
	Action=Move::Drop;
	Duration=.39f;
}

FVector UTrapVault::BellAt() const
{
	const double X=Pivot();
	if (Page().Beat==Vault::Victory) return {3400,0,154};
	if (Page().Beat==Vault::Chains) return {X-210,0,470};
	if (Page().Beat==Vault::Bench || Page().Beat==Vault::Crossing) return {X-300,-445,592};
	const FVector Fallen(X-355,0,158);
	if (Action==Move::Open) return Fallen;
	if (Action==Move::Drop)
	{
		const double T=FMath::SmoothStep(0.,1.,double(Timer/Duration));
		return FMath::Lerp(DropStart,Fallen,T)+FVector(0,0,FMath::Sin(PI*T)*216);
	}
	const bool Final=Page().Beat==Vault::LastSwing;
	const double Radius=Final ? 952. : 2010.;
	if (Action==Move::Wind)
	{
		const auto Lift=FVector(X-535,-535,480+165.*Timer/Duration);
		const auto Start=FVector(X-Radius*FMath::Cos(1.4),-Radius*FMath::Sin(1.4),172);
		return FMath::Lerp(Lift,Start,FMath::SmoothStep(Duration-.65f,Duration,Timer));
	}
	if (Action==Move::Rest) return {X-485,510,393};
	const double Angle=(Timer/Duration-.5)*2.8;
	return {X-Radius*FMath::Cos(Angle),Radius*FMath::Sin(Angle),112+43*FMath::Abs(Angle)};
}

void UTrapVault::Swing(float Dt)
{
	const bool Last=Page().Beat==Vault::LastSwing;
	const float Before=Timer;
	Timer+=Dt;
	if (Action==Move::Wind)
	{
		const int Tick=FMath::FloorToInt((Timer-Duration+1.55f)*3);
		if (Tick>=0 && LastRatchet!=Tick)
		{
			LastRatchet=Tick;
			Field->Bell(BellAt(),.42f+.048f*Tick);
			if (Tick==0) UE_LOG(LogAIAtlas,Display,TEXT("M6_RATCHET phase=%d"),Page().Beat);
		}
		if (Timer>=Duration)
		{
			Action=Move::Sweep;
			Contact=Evaded=false;
			Timer=0;
			Duration=Last ? 1.12f : 1.42f;
			Notice=0;
		}
		return;
	}
	if (Action==Move::Sweep)
	{
		const auto P=Field->Player();
		if (!Contact && Vault::Intersects(Before/Duration,Timer/Duration,Vault::Fraction(P.X,P.Y,Pivot())))
		{
			Contact=true;
			const bool Cover=!Last && !Field->Visible({Pivot(),0,100},P);
			Evaded=Cover || Hero->Dodging();
			if (Evaded) Meter.Earn(Cover ? Vault::Charge::Cover : Vault::Charge::Evade);
			else
			{
				++Hits;
				Field->Health=FMath::Max(0,Field->Health-42);
				Field->Hurt=.62f;
				Say(TEXT("Too early? Dodge just before the chain reaches your feet."),1.7f);
			}
			Field->Bell(P,Evaded ? 1.56f : .52f);
			UE_LOG(LogAIAtlas,Display,TEXT("M6_SWEEP final=%d cover=%d dodge=%d hp=%d"),
				Last,Cover,Hero->Dodging(),Field->Health);
		}
		if (Timer<Duration) return;
		if (Evaded) Counter();
		else { Action=Move::Rest; Timer=0; }
		return;
	}
	if (Action==Move::Drop)
	{
		if (Timer>=Duration)
		{
			Timer=0;
			Action=Move::Open;
			Duration=3.35f;
			Field->Bell(BellAt(),.68f);
		}
		return;
	}
	if (Action==Move::Open && Timer<Duration) return;
	if (Action==Move::Rest && Timer<1.05f) return;
	Action=Move::Wind;
	Timer=0;
	LastRatchet=-1;
	Duration=Last ? 1.83f : 2.21f;
}
