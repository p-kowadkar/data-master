#include "AtlasRoute.h"
#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "EmberStreet.h"
#include "StreetStory.h"
#include "BellJournal.h"
#include "GameFramework/PlayerController.h"
#include "Components/BoxComponent.h"
#include "Kismet/GameplayStatics.h"
#include "UnrealClient.h"

void UAtlasRoute::StreetRun(int32 Mode)
{
	using namespace Street;
	auto* Town = Hero->StreetScene.Get();
	const int32 Route = Mode==1 ? Voice : Mode==2 ? Drain : Roof;
	const int32 Decision = Mode==2 ? Scorched : Mended;
	const bool Return = FParse::Param(FCommandLine::Get(),TEXT("AtlasReturn"));
	const bool Screens = FParse::Param(FCommandLine::Get(),TEXT("AtlasScreens"));
	auto Snapshot = [this,Screens](const TCHAR* Title)
	{
		if (!Screens) return;
		Wait(.2f);
		const FString Name = FString(TEXT("M3-"))+Title;
		Queue(Name,[Name]
		{
			FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/(Name+TEXT(".png")),true,false);
			return true;
		});
		Wait(.24f);
	};
	auto Check = [this,Town](const TCHAR* Label, int32 Have, int32 Absent=0)
	{
		Queue(Label,[this,Town,Label,Have,Absent]
		{
			const int32 S = Town->Flags();
			UE_LOG(LogAIAtlas, Display, TEXT("M3_CHECK %s flags=%d"),Label,S);
			Require(Valid(S) && (S&Have)==Have && !(S&Absent) && !Town->CantSave &&
				Town->Group("Arin")->IsVisible()==!(S & Missing) &&
				Town->Group("Boot")->IsVisible()==!!(S & Missing) &&
				Town->Group("Wisp")->IsVisible()==!!(S & Following) &&
				Town->Group("Patch")->IsVisible()==!!(S & Mended) &&
				Town->Group("Soot")->IsVisible()==!!(S & Scorched) &&
				Town->Group("Gate")->IsVisible()==!(S & Drain),Label);
			return true;
		});
	};
	auto Word = [this,Town,Screens](const TCHAR* Text, bool Capture=false)
	{
		Queue(TEXT("speak"),[this,Town,Text,Capture,Screens]
		{
			if (bFirst) Key(EKeys::F,true);
			if (!Town->Listening()) return false;
			Key(EKeys::F,false);
			Require(UGameplayStatics::IsGamePaused(Hero),TEXT("word panel paused"));
			if (Capture && Screens && Age<.25f)
			{
				if (!FScreenshotRequest::IsScreenshotRequested())
					FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/TEXT("M3-word.png"),true,false);
				Age = .25f;
				return false;
			}
			Town->TypeWord(Text);
			Require(!Town->Listening() && !UGameplayStatics::IsGamePaused(Hero),TEXT("word panel released"));
			return true;
		});
		Wait(.28f);
	};
	auto Seller = [&,this]
	{
		Walk(-1080,580,0);
		Face(90,-4);
		if (Mode==1 && !Return)
		{
			Snapshot(TEXT("market"));
			if (bProfile)
			{
				Wait(1);
				for (int N=1; N<=3; ++N)
					Queue(FString::Printf(TEXT("tea %d"),N),[this]{ return Age>=2.f; });
			}
		}
		if (Decision==Scorched && !Return)
		{
			Queue(TEXT("aim at rocket"),[this,Town]
			{
				PC->SetControlRotation((Town->Fuse->GetComponentLocation()-Hero->GetActorLocation()-FVector(0,0,80)).Rotation());
				return true;
			});
			Wait(.3f);
			Tap(EKeys::LeftMouseButton);
			Snapshot(TEXT("flare"));
			Wait(1.6f);
		}
		Tap(EKeys::X);
		Check(TEXT("seller remembers"),Decision,Street::Market ^ Decision);
		if (Return)
		{
			Snapshot(Decision==Scorched?TEXT("soot"):TEXT("patch"));
			Tap(EKeys::V);
			Snapshot(TEXT("counter"));
			Tap(EKeys::V);
		}
		Walk(-1030,0,0);
	};
	auto Canal = [&,this](bool Open)
	{
		Walk(-1030,-950,0);
		Walk(730,-950,-240);
		Walk(730,-1060,-240);
		Face(-90,-12);
		if (Open)
		{
			Check(TEXT("sluice approach"),Missing,MetSage|Routes);
			Tap(EKeys::X);
			Check(TEXT("sluice open"),Drain);
			Snapshot(TEXT("sluice"));
		}
		else
		{
			Queue(TEXT("wisp reaction"),[this,Town]
			{
				Require(Town->Hinted,TEXT("wisp found hidden track"));
				return true;
			});
			Snapshot(TEXT("wisp"));
		}
		Walk(730,-950,-240);
		Walk(-1030,-950,0);
		Walk(-1030,0,0);
	};
	if (Return)
	{
		Check(TEXT("reloaded"),Missing|Visited|Route|Decision|Moon|Following,Routes ^ Route);
		Queue(TEXT("restored ladder"),[this,Mode]
		{
			Require(Hero->LadderReady()==(Mode==3),TEXT("ladder restoration"));
			return true;
		});
		Seller();
	}
	else
	{
		Check(TEXT("fresh street"),0,Missing|Routes|Street::Market|Moon|Visited);
		if (Mode==1)
		{
			Walk(-800,110,0);
			Face(51,-6);
			Snapshot(TEXT("sage"));
			Walk(-1110,-170,0);
			Check(TEXT("left lesson"),MetSage,Lamp);
			Queue(TEXT("quiet"),[this,Town]
			{
				Require(Town->Demo==0 && Town->Caption().IsEmpty(),TEXT("speech interrupted"));
				return true;
			});
			Walk(-800,110,0);
			Wait(1.3f);
			Check(TEXT("recap lights lamp"),Lamp);
			Face(30,-5);
			Snapshot(TEXT("wick"));
			Seller();
		}
		if (Mode==2) Canal(true);
		if (Mode==3)
		{
			Walk(-560,950,0);
			Walk(1025,950,360);
			Face(0);
			Tap(EKeys::SpaceBar);
			Wait(.55f);
			Walk(1560,950,480);
			Face(0,0);
			Check(TEXT("roof approach"),Missing,Routes);
			Tap(EKeys::LeftMouseButton);
			Wait(.9f);
			Check(TEXT("tower decoy"),Roof);
			Snapshot(TEXT("roof"));
			Walk(1560,280,0);
			Walk(520,365,0);
			Walk(-565,365,0);
		}
	}
	Walk(-286,0,0);
	Face(0,-8);
	Check(TEXT("single loss"),Missing);
	if (Mode==1 && !Return)
	{
		Snapshot(TEXT("well"));
		Word(TEXT("demon  destructo"),true);
		Check(TEXT("changed rune"),Alert,Voice);
		Word(TEXT("ember"));
		Check(TEXT("spoken clue"),Voice,Alert);
	}
	Tap(EKeys::X);
	Check(TEXT("Archive threshold"),Visited|Route,Routes ^ Route);
	if (!Return)
	{
		Word(TEXT("moonlight"));
		Check(TEXT("wisp joins"),Moon|Following);
		Word(TEXT("moonlight"));
		Check(TEXT("wisp dismissed"),Moon,Following);
		Word(TEXT("moonlight"));
		Check(TEXT("wisp returns"),Moon|Following);
		Snapshot(TEXT("moon"));
		Walk(-1030,0,0);
		if (Mode==1)
		{
			Canal(false);
			Walk(-421,314,0);
			Face(33,-13);
			Tap(EKeys::X);
			Snapshot(TEXT("nia"));
			Tap(EKeys::V);
			Face(39,-27);
			Snapshot(TEXT("boot"));
			Tap(EKeys::V);
			Queue(TEXT("boot dialogue"),[this,Town]
			{
				Require(Town->Caption().Contains(TEXT("boot")),TEXT("Nia holds evidence"));
				return true;
			});
		}
		else Seller();
	}
	Check(TEXT("end state"),Missing|Visited|Decision|Route|Moon|Following,Routes ^ Route);
	Queue(TEXT("scene"),[this,Town,Mode,Return]
	{
		Require(Town->BellsHeard==(Return ? 0 : 1),TEXT("disappearance count"));
		if (!bFailed) UE_LOG(LogAIAtlas,Display,TEXT("M3_STREET_OK mode=%d return=%d events=%d flags=%d sequence=%d"),
			Mode,Return,Town->BellsHeard,Town->Flags(),Town->Journal->Page->Sequence);
		return true;
	});
}
#endif
