#include "AtlasRoute.h"
#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "AtlasFolio.h"
#include "BellJournal.h"
#include "EmberStreet.h"
#include "StreetStory.h"
#include "TrapVault.h"
#include "TurningArchive.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "UnrealClient.h"

void UAtlasRoute::PlayerRun(int32 Mode)
{
	using F=UAtlasFolio;
	auto* Menu=PC->FindComponentByClass<F>();
	auto* J=Hero->Hall->Journal.Get();
	auto* Page=J->Page.Get();
	auto* A=&Page->Archive;
	auto Check=[this](const TCHAR* Label,TFunction<bool()> Test)
	{
		Queue(Label,[this,Test,Label]{
			Require(Test(),Label);
			if (!bFailed) UE_LOG(LogAIAtlas,Display,TEXT("M7_CHECK %s"),Label);
			return true;
		});
	};
	auto Snap=[this](FString Name)
	{
		if (!FParse::Param(FCommandLine::Get(),TEXT("AtlasScreens"))) return;
		Wait(.3f);
		Queue(Name,[this,Name]{
			if (bFirst) FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/(TEXT("M7-")+Name+TEXT(".png")),true,false);
			return !bFirst && !FScreenshotRequest::IsScreenshotRequested();
		});
	};
	if (Mode==4 && J->ActiveProfile==1)
	{
		Check(TEXT("second journey clean"),[=]{return !Menu->Visible() && !A->Restored && !Page->StreetFlags && !Page->Sequence;});
		Tap(EKeys::Escape);
		Queue(TEXT("write second"),[Menu]{ Menu->Choose(5);return true; });
		Check(TEXT("separate checkpoint"),[=]{return Page->Sequence==1 && !J->LastWriteFailed;});
	}
	else
	{
		Check(TEXT("cover paused"),[=,this]{return Menu && Menu->Visible() && Menu->Title && Menu->CoverArt && UGameplayStatics::IsGamePaused(Hero);});
		Snap(TEXT("cover"));
		if (Mode==4)
		{
			Check(TEXT("settings persisted"),[=]{return Menu->Translate(EKeys::B)==EKeys::V && Menu->Low && Menu->Large && Menu->Reduced &&
				Menu->Music==0 && Menu->FX==0 && Menu->ToggleAim && Menu->Fov==95;});
			Queue(TEXT("next journey"),[Menu]{Menu->Choose(5); Menu->Choose(1);return false;});
			return;
		}
		if (Mode==3)
		{
			Tap(EKeys::Gamepad_DPad_Down); Tap(EKeys::Gamepad_FaceButton_Bottom);
			Check(TEXT("controller journal"),[Menu]{return Menu->Menu==F::Notes;});
			Snap(TEXT("notes"));
			Tap(EKeys::Gamepad_FaceButton_Right);
			Queue(TEXT("tune"),[Menu]{
				Menu->Choose(2);
				for (int I=0;I<5;++I) Menu->Choose(0,-1);
				for (int I=0;I<9;++I) Menu->Choose(1,-1);
				for (int I : {2,5,7,8,9}) Menu->Choose(I);
				return true;
			});
			Snap(TEXT("settings"));
			Tap(EKeys::Escape);
			Queue(TEXT("pick view"),[Menu]{Menu->Choose(3);Menu->Choose(1);return true;});
			Tap(EKeys::B);
			Check(TEXT("old binding removed"),[Menu]{return !Menu->Translate(EKeys::V).IsValid() && Menu->Translate(EKeys::B)==EKeys::V;});
			Snap(TEXT("controls"));
			Tap(EKeys::Escape);
			Queue(TEXT("swap pad"),[Menu]{ Menu->Choose(4); Menu->Choose(1); return true; });
			Tap(EKeys::Gamepad_FaceButton_Left);
			Check(TEXT("pad swap"),[Menu]{return Menu->Translate(EKeys::Gamepad_FaceButton_Left)==EKeys::Gamepad_RightThumbstick &&
				Menu->Translate(EKeys::Gamepad_RightThumbstick)==EKeys::Gamepad_FaceButton_Left;});
			Tap(EKeys::Escape);
		}
		Tap(EKeys::Enter); Wait(.45f);
		Check(TEXT("world running"),[=,this]{return !Menu->Visible() && !UGameplayStatics::IsGamePaused(Hero);});
		if (Mode==3)
		{
			Tap(EKeys::B);
			Check(TEXT("remapped view"),[this]{return Hero->FirstPerson();});
			Snap(TEXT("first"));
			Tap(EKeys::Gamepad_FaceButton_Left);
			Check(TEXT("remapped pad"),[this]{return !Hero->FirstPerson();});
			Tap(EKeys::RightMouseButton);
			Check(TEXT("toggle aim"),[this]{return Hero->Focusing();});
			Queue(TEXT("hold"),[this]{Key(EKeys::LeftShift,true);Key(EKeys::W,true);return true;});
			Wait(.12f); Tap(EKeys::Escape);
			Queue(TEXT("freeze"),[this]{SavedTarget=Hero->GetActorLocation();return true;});
			Snap(TEXT("pause")); Wait(.45f);
			Check(TEXT("pause freezes movement"),[=,this]{return Menu->Visible() && !Hero->Focusing() && !Hero->Sprinting() &&
				SavedTarget.Equals(Hero->GetActorLocation(),.01);});
			Tap(EKeys::Escape);
			Queue(TEXT("let go"),[this]{Key(EKeys::LeftShift,false);Key(EKeys::W,false);return true;});
			Wait(.42f);
			Snap(TEXT("low"));
		}
		if (Mode==1)
		{
			Check(TEXT("unplayed slot"),[=]{return !Page->Sequence && !Page->StreetFlags && !A->Clears && !A->Restored;});
			Snap(TEXT("start"));
			Walk(-1080,580,0); Face(90,-4); Tap(EKeys::X);
			Check(TEXT("mended the awning"),[Page]{return !!(Page->StreetFlags & Street::Mended);});
			WaterRun(1);
			WaterRun(2);
			Check(TEXT("earned threshold"),[=]{return A->Here==AtlasTrial::VaultGate && A->Courier() && A->ReachedVault && A->Clears==4;});
			VaultRun(1);
			Tap(EKeys::X); Wait(1.f);
			Walk(-1050,650,0); Tap(EKeys::X);
			Check(TEXT("seal inside visor"),[this]{return Hero->StreetScene->Caption().Contains(TEXT("visor"));});
			Walk(-367,313,0); Tap(EKeys::X);
			Check(TEXT("stamp discovered"),[Page]{return Page->SawStamp;});
			Wait(7.f);
			Check(TEXT("epilogue"),[=]{return Menu->Visible() && Menu->Menu==F::Finale && A->Restored && !J->LastWriteFailed;});
			Snap(TEXT("ending"));
			Tap(EKeys::Enter);
		}
		if (Mode==2 || Mode==6)
		{
			if (Mode==6) Check(TEXT("torn save recovered"),[J]{return J->Recovered && !J->ReadOnly;});
			Check(TEXT("completed journey restored"),[=,this]{return Page->SawStamp && A->Restored && A->Courier() &&
				A->Here==0 && Hero->VaultFight->Awards==0 && Page->Revision==1;});
			Walk(-286,0,0);
			Queue(TEXT("hold through travel"),[this]{Key(EKeys::LeftShift,true);Key(EKeys::RightMouseButton,true);return true;});
			Wait(.16f);
			Check(TEXT("pressed before lift"),[this]{return Hero->Sprinting() && Hero->Focusing();});
			Tap(EKeys::E); Wait(.82f);
			Check(TEXT("room clears held inputs"),[this]{return !Hero->Sprinting() && !Hero->Focusing();});
			Queue(TEXT("release"),[this]{Key(EKeys::LeftShift,false);Key(EKeys::RightMouseButton,false);return true;});
			Tap(EKeys::E); Wait(.82f);
			Check(TEXT("exploration stays open"),[=,this]{return Hero->AtWell() && A->Here==0 && Page->SawStamp && !Menu->Visible();});
		}
		if (Mode==5)
		{
			Wait(1.5f);
			for (int I=1; I<=3; ++I)
			{
				int Begin=Steps.Num();
				Circuit();
				for (int N=Begin; N<Steps.Num(); ++N) Steps[N].Label=FString::Printf(TEXT("roof %d"),I);
			}
			Walk(-286,0,0); Tap(EKeys::X);
			for (int I=1; I<=3; ++I)
			{
				int Begin=Steps.Num();
				Tap(EKeys::E); Wait(1.12f);
				Check(TEXT("chamber loaded"),[A]{return A->Here==AtlasTrial::Landing;});
				Tap(EKeys::E); Wait(1.12f);
				Check(TEXT("lift returned"),[A]{return A->Here==AtlasTrial::Town;});
				for (int N=Begin; N<Steps.Num(); ++N) Steps[N].Label=FString::Printf(TEXT("transition %d"),I);
			}
			WaterRun(6);
		}
	}
	Queue(TEXT("complete"),[=]{
		UE_LOG(LogAIAtlas,Display,TEXT("M7_PLAYER_OK mode=%d journey=%d restored=%d stamp=%d saves=%d"),
			Mode,J->ActiveProfile+1,A->Restored,Page->SawStamp,Page->Sequence);
		return true;
	});
}
#endif
