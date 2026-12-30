#include "AtlasRoute.h"
#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "BellJournal.h"
#include "BellWorkshop.h"
#include "TurningArchive.h"
#include "EmberStreet.h"
#include "Aqueduct.h"
#include "StreetStory.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "UnrealClient.h"

void UAtlasRoute::WaterRun(int32 Mode)
{
	using namespace AtlasTrial;
	auto* A=Hero->Waterway.Get();
	auto* H=Hero->Hall.Get();
	auto* W=PC->FindComponentByClass<UBellWorkshop>();
	auto* S=&H->State();
	auto* P=H->Journal->Page.Get();
	auto Check=[this](const TCHAR* Label,TFunction<bool()> Test)
	{
		Queue(Label,[this,Test,Label]
		{
			Require(Test(),Label);
			if (!bFailed) UE_LOG(LogAIAtlas,Display,TEXT("M5_CHECK %s"),Label);
			return true;
		});
	};
	auto Snap=[this](FString Name)
	{
		if (!FParse::Param(FCommandLine::Get(),TEXT("AtlasScreens"))) return;
		Queue(Name,[this,Name]
		{
			if (bFirst) FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/(TEXT("M5-")+Name+TEXT(".png")),true,false);
			return !bFirst && !FScreenshotRequest::IsScreenshotRequested();
		});
	};
	auto Go=[this](double X,double Y=0,double Z=0){Walk(42000+X,Y,Z);};
	auto Target=[=,this](int Id,bool Cage=false)
	{
		Queue(TEXT("sight"),[=,this]
		{
			const auto To=A->Origin()+(Cage ? A->CageAt(Id) : A->AimAt(Id));
			PC->SetControlRotation((To-Hero->GetActorLocation()-FVector(0,0,80)).Rotation());
			return Age>.16;
		});
	};
	auto Book=[=,this]
	{
		Queue(TEXT("field book"),[=,this]
		{
			if (bFirst) Key(EKeys::Tab,true);
			if (!W->Editing()) return false;
			Key(EKeys::Tab,false);
			Require(W->FieldPractice() && W->BellCount()==A->Cages() && UGameplayStatics::IsGamePaused(Hero),TEXT("field input and pause"));
			return true;
		});
	};
	auto Evaluate=[=,this](bool Variable)
	{
		Queue(TEXT("observe chimes"),[=,this,Started=0.]() mutable
		{
			if (bFirst)
			{
				Started=FPlatformTime::Seconds();
				W->TypeFixture(Variable ? TEXT("for i in range(count):\n    cast(\"chime\")") :
					TEXT("for i in range(3):\n    cast(\"chime\")"));
				W->Run();
			}
			// Bell playback uses a real-time clock while the world is paused.
			Age=FMath::Max(.001f,float(FPlatformTime::Seconds()-Started));
			if (W->Running()) return false;
			W->Equip();
			Require(Variable==W->CanEquip(),TEXT("field approval"));
			return true;
		});
	};
	auto Close=[=,this]{ Queue(TEXT("close"),[W]{ W->Close();return true; }); Wait(.4f); };
	auto Enter=[=,this]
	{
		Walk(22200,335,0);
		Tap(EKeys::X);
		Wait(.84f);
		Check(TEXT("bank beyond seal"),[=]{return A->Active() && S->Here==Bank && S->Pending==-1 && (S->Clears & Bit(Ring));});
	};
	auto HighPath=[=,this]
	{
		Go(0,-935);
		Go(1390,-935,360);
		Face(13,-17);
		Snap(TEXT("high"));
		Go(3160,-935,360);
		Go(4470,-935);
		Go(4470);
		Wait(.21f);
	};
	if (Mode==1 || Mode==4 || Mode==5 || Mode==6)
	{
		Walk(-286,0,0);
		Queue(TEXT("street entry"),[=,this]
		{
			if (Mode==6)
			{
				// Use the same drained street flag that the M3 traversal test earns at the sluice.
				Street::Apply(P->StreetFlags,Street::Drain);
			}
			else
			{
				Hero->StreetScene->Listen();
				Hero->StreetScene->Speak(TEXT("demon destructo"));
			}
			return true;
		});
		Tap(EKeys::X);
		Tap(EKeys::E);
		Wait(.8f);
		Walk(22200,0,0);
		Check(TEXT("sealed before pass"),[=]{return !H->AtSeal() && !(S->Clears & Bit(Ring));});
		Queue(TEXT("ring book"),[=,this]
		{
			if (bFirst) Key(EKeys::X,true);
			if (!H->Editing()) return false;
			Key(EKeys::X,false);
			H->TypeFixture(TEXT("for i in range(count):\n    if i >= limit:\n        print('jump')\n    else:\n        print('walk')"));
			H->Run(true);
			return true;
		});
		Queue(TEXT("ring test"),[=,this]
		{
			if (H->Job) return false;
			Require(S->Clears==Bit(Ring),TEXT("direct ring pass"));
			H->Close();
			return true;
		});
		Wait(.4f);
		Enter();
	}
	if (Mode==1)
	{
		Face(0,-6);
		Snap(TEXT("bank"));
		Tap(EKeys::V);
		Go(300);
		Target(0);
		Tap(EKeys::E);
		Check(TEXT("wet triple in first person"),[=,this]
		{
			return Hero->FirstPerson() && A->Chain.Count==3 && W->Energy()==85 &&
				A->Enemies[0].Body.Health==1 && A->Enemies[1].Body.Health==1 && A->Enemies[2].Body.Health==1;
		});
		Snap(TEXT("arc"));
		Tap(EKeys::E);
		Check(TEXT("arc recovery"),[=]{return W->Energy()==85;});
		Wait(3.2f);
		Target(0);
		Tap(EKeys::E);
		Tap(EKeys::V);
		Go(1460);
		Target(3);
		Tap(EKeys::LeftMouseButton);
		Check(TEXT("shield blocks frontal spark"),[=]{return A->Blocked==1 && A->Enemies[3].Body.Health==5;});
		Wait(1.1f);
		Target(3);
		Tap(EKeys::E);
		Check(TEXT("dry single"),[=]{return A->Chain.Count==1 && !S->Wheel && A->Enemies[3].Body.Guard;});
		Target(3);
		Tap(EKeys::Q);
		Tap(EKeys::Q);
		Check(TEXT("rain cost once"),[=]{return A->Water.Left>4 && W->Energy()==65;});
		Snap(TEXT("rain"));
		Wait(3.05f);
		Target(3);
		Tap(EKeys::E);
		Check(TEXT("rain to relay"),[=]{return A->Chain.Count==2 && S->Wheel && !A->Enemies[3].Body.Guard;});
		Target(3);
		Tap(EKeys::LeftMouseButton);
		Go(2660);
		Check(TEXT("rain expired"),[=]{return A->Water.Left<=0;});
		Target(1,true);
		Snap(TEXT("two"));
		Book();
		Evaluate(false);
		Check(TEXT("three cannot open two"),[=]{return !W->Revision() && W->Failed() && W->Lit()==3 && S->Released==0;});
		Snap(TEXT("constant"));
		Evaluate(true);
		Close();
		Check(TEXT("prepared once"),[=]{return W->Revision()==1 && P->Count==3;});
		Target(0,true);
		Tap(EKeys::R);
		Tap(EKeys::R);
		Wait(.51f);
		Check(TEXT("two moving locks"),[=]{return S->Released==1 && A->Cages()==5 && !S->Courier() && W->EchoDelay()>4;});
	}
	if (Mode==2)
	{
		Check(TEXT("first row restored"),[=]{return A->Active() && S->Here==Bank && S->Wheel && A->Cages()==5 && W->Revision()==1;});
		if (FParse::Param(FCommandLine::Get(),TEXT("AtlasPlayer"))) Wait(5.2f);
		else HighPath();
		Go(3940);
		Target(2,true);
		Snap(TEXT("five"));
		Tap(EKeys::R);
		Wait(1.15f);
		Check(TEXT("five moving locks same revision"),[=]{return S->Courier() && !A->Cages() && W->Revision()==1 && W->Energy()==75;});
		Face(143,-8);
		Snap(TEXT("courier"));
		Go(4540);
		Wait(.21f);
		Face(0,10);
		Snap(TEXT("vault"));
	}
	if (Mode==3)
	{
		Check(TEXT("saved courier warning"),[=]{return A->Active() && S->Here==VaultGate && S->Courier() && S->ReachedVault && W->Revision()==1;});
		Tap(EKeys::G);
		Wait(.74f);
		Check(TEXT("return to ring"),[=]{return !A->Active() && S->Here==Ring && S->Courier();});
		Tap(EKeys::E); Wait(.67f);
		Tap(EKeys::E); Wait(.67f);
		Check(TEXT("home with progress"),[=,this]{return Hero->AtWell() && S->Here==Town && S->Courier() && S->Clears==Bit(Ring);});
	}
	if (Mode==4)
	{
		Queue(TEXT("exhaust"),[W]{ W->Mana=0; W->RegenAt=1.e9;return true; });
		Target(0);
		Tap(EKeys::Q); Tap(EKeys::E); Tap(EKeys::R);
		Check(TEXT("empty bar no spend"),[=]{return A->Water.Left==0 && !A->Chain.Count && !W->Energy();});
		HighPath();
		Check(TEXT("dry zero mana"),[=]{return !A->Attacks && A->Health==100 && !W->Energy() &&
			S->ReachedVault && S->Here==VaultGate && !S->Wheel && !S->Released && !W->Revision();});
	}
	if (Mode==5)
	{
		Book(); Evaluate(true); Close();
		Target(0); Tap(EKeys::R);
		Wait(.62f);
		Check(TEXT("echo stagger"),[=]{return W->Energy()==85 && A->Enemies[0].Body.Stun>0 && A->Enemies[2].Body.Stun>0;});
		Go(973);
		Queue(TEXT("wait for windup"),[A]{return A->Enemies[0].Body.Windup>0;});
		Snap(TEXT("danger"));
		Queue(TEXT("combat defeat"),[=]{return A->Retries==1 && !H->Moving;});
		Check(TEXT("ordinary defeat keeps spell"),[=]{return S->Here==Bank && S->Clears==4 && !S->Remedy && W->Revision()==1 && A->Health==100;});
		Queue(TEXT("fall from edge"),[=,this]{Hero->SetActorLocation(A->Origin()+FVector(0,840,-236));return true;});
		Wait(.9f);
		Check(TEXT("fall to bank"),[=]{return A->Retries==2 && S->Here==Bank && W->Revision()==1 && S->Clears==4;});
	}
	if (Mode==6)
	{
		Go(300);
		Target(0);
		if (bProfile)
		{
			Wait(1);
			for (int I=1; I<=3; ++I)
			{
				Tap(EKeys::E);
				Queue(FString::Printf(TEXT("swarm %d"),I),[this]{return Age>=2.f;});
				Queue(TEXT("reset swarm"),[A]{A->ResetEncounter();return true;});
				Wait(1.24f);
			}
		}
		Go(1450);
		Queue(TEXT("aim at stones behind the keeper"),[=,this]
		{
			PC->SetControlRotation((A->Origin()+FVector(2720,-199,0)-Hero->GetActorLocation()-FVector(0,0,80)).Rotation());
			return true;
		});
		Wait(.2f);
		Tap(EKeys::LeftMouseButton);
		Wait(.91f);
		Check(TEXT("investigates sound"),[=]{return A->Enemies[3].Body.Alert && A->Enemies[3].At.X>2380;});
		Target(3); Tap(EKeys::LeftMouseButton);
		Check(TEXT("unguarded back"),[=]{return A->Enemies[3].Body.Guard && A->Enemies[3].Body.Health==4;});
		Target(3); Tap(EKeys::E);
		Check(TEXT("street sluice powers relay"),[=]{return A->Water.Sluice && A->Water.Left==0 && S->Wheel && !A->Enemies[3].Body.Guard;});
	}
	if (Mode==7)
	{
		// Migration only. Run in a copy of a completed M4 profile that returned home.
		Check(TEXT("upgraded home"),[=]{
			return S->Here==Town && S->Clears==15 && !S->Wheel && !S->Released && !S->ReachedVault &&
				P->Schema==5 && (P->StreetFlags & Street::Visited);
		});
		Walk(-286,0,0);
		Tap(EKeys::E); Wait(.8f);
		Walk(22200,0,0);
		Enter();
		HighPath();
		Go(3980,-350);
		Go(2570,240);
		Tap(EKeys::X);
		Check(TEXT("hand crank no spell"),[=]{return S->Wheel && !A->Chain.Count && S->Clears==15;});
		Tap(EKeys::G); Wait(.74f);
		Tap(EKeys::E); Wait(.74f);
		Tap(EKeys::E); Wait(.74f);
		Check(TEXT("upgraded return"),[=,this]{return Hero->AtWell() && S->Here==Town && S->ReachedVault && S->Clears==15;});
	}
	Check(TEXT("durable checkpoint"),[=]{return !H->Unsaved && !A->Unsaved && S->Valid() && S->Pending==-1;});
	Queue(TEXT("finish"),[=]
	{
		UE_LOG(LogAIAtlas,Display,TEXT("M5_WATER_OK mode=%d here=%d wheel=%d rows=%d courier=%d vault=%d retry=%d clears=%d echo=%d"),
			Mode,S->Here,S->Wheel,S->Released,S->Courier(),S->ReachedVault,A->Retries,S->Clears,W->Revision());
		return true;
	});
}
#endif
