#include "Aqueduct.h"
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

void UAqueduct::Alert(FVector At,int Direct)
{
	for (int I=0; I<Flood::Imps; ++I)
	{
		auto& E=Enemies[I];
		if (!E.Body.Health || FVector::Dist2D(At,E.At)>920) continue;
		E.Noise=At;
		E.Body.Alert=true;
		E.Body.Listen=2.6f;
		if (I!=Direct && I<3 && Direct>=0 && Direct<3)
		{
			E.Away=(E.At-At).GetSafeNormal2D();
			E.Body.Scatter=.59f;
		}
	}
}

void UAqueduct::Strike(int Id,Flood::Spell Action)
{
	if (Id==Flood::Relay) { if (Action==Flood::Spell::Arc) Power(); return; }
	auto& E=Enemies[Id];
	const bool Wet=Water.Pools({E.At.X,E.At.Y})!=0;
	const bool Front=FVector::DotProduct(FRotator(0,E.Yaw,0).Vector(),(Player()-E.At).GetSafeNormal2D())>.05;
	const auto Hit=E.Body.Strike(Action,Wet,Front);
	if (Hit==Flood::Impact::Block)
	{
		++Blocked;
		Tell(TEXT("Guarded   /   Draw it away with Spark or shock it in water."));
	}
	if (Hit==Flood::Impact::Break) Tell(TEXT("Wet shock   /   Guard broken"));
	Bell(E.At,Hit==Flood::Impact::Block ? .64f : 1.07f+Id*.11f);
	UE_LOG(LogAIAtlas,Display,TEXT("M5_HIT id=%d spell=%d wet=%d impact=%d hp=%d"),Id,int(Action),Wet,int(Hit),E.Body.Health);
}

bool UAqueduct::Spark(const FHitResult& Hit)
{
	if (!Active()) return false;
	if (Hero->VaultFight->Active() && Hero->VaultFight->Spark(Hit)) return true;
	if (Hit.bBlockingHit)
	{
		const int Id=HitId(Hit);
		Alert(Hit.ImpactPoint-Origin(),Id);
		if (Id>=0 && Id<Flood::Imps) Strike(Id,Flood::Spell::Spark);
		else if (Id==Flood::Relay) Tell(TEXT("Arc powers this relay. Or use X at the crank."));
	}
	return true;
}

void UAqueduct::Rain()
{
	if (RainCD>0) { Tell(TEXT("Rain is recovering.")); return; }
	const auto Hit=Hero->RodTrace(Hero->Target());
	const FVector At=Hit.ImpactPoint-Origin();
	if (!Hit.bBlockingHit || At.X<0 || At.X>4120 || FMath::Abs(At.Y)>545 ||
		At.Z>270 || FVector::Dist(At,Player())>2100)
	{
		Tell(TEXT("Aim at the lower stones or a nearby imp."));
		return;
	}
	if (!Book()->Spend(Flood::RainCost)) { Tell(TEXT("Rain needs 20 mana.")); return; }
	Water.Rain={At.X,At.Y};
	Water.Left=Flood::RainTime;
	RainCD=Flood::RainRecovery;
	Hero->VaultFight->Magic();
	Tell(TEXT("Rain   /   Wet for five seconds. Follow the second set of prints."));
	Bell(At,1.5f);
	UE_LOG(LogAIAtlas,Display,TEXT("M5_RAIN time=5 mana=%d"),Book()->Energy());
}

void UAqueduct::Arc()
{
	if (ArcCD>0) { Tell(TEXT("Arc is recovering.")); return; }
	const auto Hit=Hero->RodTrace(Hero->Target());
	const FVector At=Hit.ImpactPoint-Origin();
	int Start=HitId(Hit);
	if (!Hit.bBlockingHit || FVector::Dist(At,Player())>2200) { Tell(TEXT("Aim at a nearby target.")); return; }
	std::array<Flood::Conductor,Flood::Nodes> Field{};
	for (int I=0; I<Flood::Nodes; ++I)
	{
		const auto A=AimAt(I);
		Field[I]={{A.X,A.Y},I==Flood::Relay ? !Hero->VaultFight->Active() : Enemies[I].Body.Health>0};
	}
	if (Start<0 && At.Z<25)
	{
		const auto Pool=Water.Pools({At.X,At.Y});
		double Best=490;
		for (int I=0; I<Flood::Nodes; ++I)
		{
			double Dist=FVector::Dist2D(At,AimAt(I));
			if (Field[I].Active && Dist<Best && (Pool & Water.Pools(Field[I].At)) &&
				Visible(At+FVector(0,0,10),AimAt(I))) { Best=Dist; Start=I; }
		}
	}
	const auto Path=Flood::Discharge(Water,Field,Start,[this](int A,int B){return Visible(AimAt(A),AimAt(B));});
	if (!Path.Count) { Tell(TEXT("Aim at an imp, its pool, or the wheel relay.")); return; }
	if (!Book()->Spend(Flood::ArcCost)) { Tell(TEXT("Arc needs 15 mana.")); return; }
	ArcCD=Flood::ArcRecovery;
	Hero->VaultFight->Magic();
	Chain=Path;
	Tell(FString::Printf(TEXT("Arc    /    %d hit%s"),Chain.Count,Chain.Count==1 ? TEXT("") : TEXT("s")));
	Alert(AimAt(Start),Start);
	for (int I=0; I<Chain.Count; ++I)
	{
		int Id=Chain.Id[I];
		Beam(I,I ? AimAt(Chain.Parent[I]) : Hero->SparkOrigin()-Origin(),AimAt(Id),.49f);
		Strike(Id,Flood::Spell::Arc);
	}
	UE_LOG(LogAIAtlas,Display,TEXT("M5_ARC links=%d start=%d mana=%d"),Chain.Count,Start,Book()->Energy());
}

void UAqueduct::Echo()
{
	if (Book()->EchoDelay()>0) { Tell(TEXT("Echo is recovering.")); return; }
	const auto Hit=Hero->RodTrace(Hero->Target());
	const int First=HitId(Hit);
	const auto Eye=Hero->SparkOrigin()-Origin();
	const bool Latch=!Hero->VaultFight->Active() && Row.Count() && First<0 && Targetable(Hit) &&
		FVector::Dist(Player(),FVector(3330,0,150))<1440;
	TArray<int> Found;
	if (Latch)
	{
		if (!State().Wheel) { Tell(TEXT("Turn the waterwheel first. Aim Arc at the relay.")); return; }
		for (int I=0; I<Row.Count(); ++I)
		{
			if (!Visible(Eye,CageAt(I))) { Tell(TEXT("Move until every lock is in view.")); return; }
			Found.Add(I);
		}
	}
	else if (First>=0 && First<Flood::Imps && FVector::Dist(Eye,AimAt(First))<=1500)
	{
		for (int I=0; I<Flood::Imps; ++I)
		{
			int Id=(First+I)%Flood::Imps;
			if (Enemies[Id].Body.Health && FVector::Dist(Eye,AimAt(Id))<=1500 &&
				FVector::Dist(AimAt(First),AimAt(Id))<=790 && Visible(Eye,AimAt(Id))) Found.Add(Id);
		}
	}
	if (Found.IsEmpty()) { Tell(TEXT("Aim Echo at an imp or a moving cage.")); return; }
	if (!Book()->BeginEcho(Found.Num(),this))
	{
		Tell(Book()->Revision() ? TEXT("Check your mana and equipped sequence.") :
			FString::Printf(TEXT("Tab   /   Equip a loop for %d moving targets."),Found.Num()));
		return;
	}
	Hero->VaultFight->Magic();
	Locked=MoveTemp(Found);
	CageCast=Latch;
	Aborted=false;
	Row.Struck=0;
	Tell(FString::Printf(TEXT("Echo    /    %d targets"),Locked.Num()));
	UE_LOG(LogAIAtlas,Display,TEXT("M5_ECHO cages=%d count=%d mana=%d revision=%d"),CageCast,Locked.Num(),Book()->Energy(),Book()->Revision());
}

void UAqueduct::Pulse(int Index)
{
	if (!Active() || Aborted || !Locked.IsValidIndex(Index)) return;
	const int Id=Locked[Index];
	const auto Eye=Hero->SparkOrigin()-Origin();
	const auto Target=CageCast ? CageAt(Id) : AimAt(Id);
	const bool Clear=!Hero->bInTransit && FVector::Dist(Eye,Target)<1700 && Visible(Eye,Target);
	if (!Clear || (!CageCast && !Enemies[Id].Body.Health))
	{
		if (CageCast) { Aborted=true; Row.Struck=0; Tell(TEXT("Signal lost. Keep the row in view.")); }
		return;
	}
	Beam(Index%3,Eye,Target,.23f);
	Alert(Target,-1);
	UE_LOG(LogAIAtlas,Display,TEXT("M5_PULSE cages=%d id=%d world=%.4f y=%.1f"),CageCast,Id,GetWorld()->GetTimeSeconds(),Target.Y);
	if (!CageCast) { Strike(Id,Flood::Spell::Echo); return; }
	Bell(Target,.89f+Index*.13f);
	if (Row.Release(Index,Clear))
	{
		State().Released=Row.Wave;
		Save();
		Tell(State().Courier() ? TEXT("Courier    I'm free! I'll whistle before the first sweep.") :
			TEXT("The wheel turns again. Five locks now. Try the same Echo."),5);
		UE_LOG(LogAIAtlas,Display,TEXT("M5_RELEASE wave=%d courier=%d saved=%d"),Row.Wave,State().Courier(),!Unsaved);
	}
}
