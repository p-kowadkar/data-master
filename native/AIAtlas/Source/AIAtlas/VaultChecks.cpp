#include "AtlasRoute.h"
#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Aqueduct.h"
#include "BellJournal.h"
#include "BellWorkshop.h"
#include "EmberStreet.h"
#include "StreetStory.h"
#include "TrapVault.h"
#include "TurningArchive.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "UnrealClient.h"

void UAtlasRoute::VaultRun(int32 Mode)
{
	using namespace AtlasTrial;
	using Move=UTrapVault::Move;
	auto* V=Hero->VaultFight.Get();
	auto* A=Hero->Waterway.Get();
	auto* H=Hero->Hall.Get();
	auto* W=PC->FindComponentByClass<UBellWorkshop>();
	auto* P=H->Journal->Page.Get();
	auto* S=&P->Archive;
	const bool Replay=Mode==3;
	const bool First=Replay || Mode==4 || Mode==5;
	auto Check=[this](const TCHAR* Label,TFunction<bool()> Test)
	{
		Queue(Label,[this,Test,Label]
		{
			Require(Test(),Label);
			if (!bFailed) UE_LOG(LogAIAtlas,Display,TEXT("M6_CHECK %s"),Label);
			return true;
		});
	};
	auto Shot=[this](FString Name)
	{
		if (!FParse::Param(FCommandLine::Get(),TEXT("AtlasScreens"))) return;
		Queue(Name,[this,Name]
		{
			if (bFirst) FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/(TEXT("M6-")+Name+TEXT(".png")),true,false);
			return !bFirst && !FScreenshotRequest::IsScreenshotRequested();
		});
	};
	auto Go=[this](double X,double Y=0){Walk(64000+X,Y,0);};
	auto Aim=[=,this](FVector To)
	{
		Queue(TEXT("align rod"),[=,this]
		{
			PC->SetControlRotation((A->Origin()+To-Hero->GetActorLocation()-FVector(0,0,80)).Rotation());
			return Age>.088f;
		});
	};
	auto Dodge=[=,this]
	{
		Queue(TEXT("meet sweep"),[=,this]
		{
			const auto At=A->Player();
			PC->SetControlRotation(FRotator(0,0,0));
			if (V->Action!=Move::Sweep || V->Timer/V->Duration<Vault::Fraction(At.X,At.Y,V->Pivot())-.12) return false;
			Hero->DoMove(At.Y>1 ? -1 : 1,0);
			Key(EKeys::LeftControl,true);
			return true;
		});
		Queue(TEXT("evade"),[=,this]{ Key(EKeys::LeftControl,false); return V->Action==Move::Open; });
	};
	auto Counter=[=,this](bool Last)
	{
		Aim({Last ? 3615. : 1725.,0,158});
		Tap(EKeys::LeftMouseButton);
	};
	auto Book=[=,this](int Width)
	{
		Tap(EKeys::X);
		Queue(TEXT("ward training"),[=,this]
		{
			if (!H->Editing()) return false;
			Require(H->VaultDesk() && UGameplayStatics::IsGamePaused(Hero),TEXT("untimed ward"));
			S->Width=Width;
			H->Run(false);
			return true;
		});
		Queue(TEXT("trained"),[H]{return H->Trained && !H->Job;});
	};
	auto Home=[=,this]
	{
		Check(TEXT("saved victory"),[=]{return S->Beat==Vault::Victory && S->Restored && V->Active();});
		Tap(EKeys::X); Wait(.84f);
		Check(TEXT("inn lift"),[=,this]{return !V->Active() && S->Here==Town && Hero->StreetScene->Group("Return")->IsVisible() &&
			Hero->StreetScene->Group("Postman")->IsVisible()==S->Courier() && !Hero->StreetScene->Group("Arin")->IsVisible();});
		Face(90,4);
		Shot(TEXT("inn"));
	};
	if (Mode==2)
	{
		Check(TEXT("reloaded trophy"),[=]{return S->Courier() && S->Forecasts==2 && !V->Awards;});
		Home();
		Walk(-1050,650,0);
		Tap(EKeys::X);
		Check(TEXT("repair old damage"),[=]{return S->Repaired && (P->StreetFlags & Street::Scorched);});
		Tap(EKeys::X);
		Check(TEXT("seal in visor"),[this]{return Hero->StreetScene->Caption().Contains(TEXT("visor"));});
		Walk(-367,313,0);
		Tap(EKeys::X);
		Check(TEXT("toll stamp"),[this]{return Hero->StreetScene->Caption().Contains(TEXT("Bellwood"));});
	}
	if (Mode==6)
	{
		Check(TEXT("home survives restart"),[=,this]{return S->Here==Town && S->Restored && !S->Courier() && !V->Awards &&
			Hero->StreetScene->Group("Return")->IsVisible() && !Hero->StreetScene->Group("Postman")->IsVisible() &&
			Hero->StreetScene->Group("Patch")->IsVisible();});
		Walk(-286,0,0); Tap(EKeys::E); Wait(.72f);
		Check(TEXT("well remains open"),[=]{return S->Here==Landing && S->Restored;});
		Tap(EKeys::E); Wait(.8f);
	}
	if (First) Tap(EKeys::V);
	if (Mode==1 || Mode==4 || Replay || Mode==7)
	{
		if (!FParse::Param(FCommandLine::Get(),TEXT("AtlasPlayer"))) Queue(TEXT("gate setup"),[=,this]
		{
			if (Mode==7)
				Require(P->Schema==5 && S->Here==Town && S->ReachedVault && S->Courier() && !S->Restored && W->Revision()==1,
					TEXT("migrated M5 journey"));
			else if (Replay) Require(S->Restored && S->Repaired && !S->Rematch && S->Here==Town,TEXT("repeat after home"));
			else
			{
				// Start at M5's threshold. Combat, movement, the ward and rewards run normally.
				P->StreetFlags=Street::Missing|Street::Voice|Street::Visited|(First ? Street::Mended : Street::Scorched);
				S->Clears=Bit(Ring);
				S->ReachedVault=true;
				S->Wheel=!First;
				S->Released=First ? 0 : 2;
				if (!First) Require(W->EquipFromArchive(TEXT("for i in range(count):\n    cast(\"chime\")")),TEXT("prepare Echo"));
			}
			return H->Travel(VaultGate);
		});
		Wait(.85f);
		Tap(EKeys::X); Wait(.72f);
		Check(TEXT("vault entry"),[=,this]{return V->Active() && S->Here==Arena && S->Beat==Vault::Swing &&
			S->Rematch==Replay && V->Warnings==int(S->Courier()) && Hero->FirstPerson()==First;});
		if (Mode==7)
		{
			Tap(EKeys::G); Wait(.72f);
			Check(TEXT("migrated gate return"),[=]{return S->Here==VaultGate && S->Courier() && W->Revision()==1;});
		}
	}
	if (Mode==1 || Mode==4 || Replay)
	{
		Face(0,4);
		Shot(First ? TEXT("helmet") : TEXT("general"));
		if (Mode==4)
		{
			for (int I=1; I<=3; ++I) Queue(TEXT("take swing"),[=]{return V->Hits==I;});
			Queue(TEXT("recover at entry"),[=]{return V->Falls==1 && !H->Moving;});
			Check(TEXT("combat only"),[=]{return A->Health==100 && !S->Forecasts && S->BadPair<0 && S->Beat==Vault::Swing;});
		}
		if (First) Dodge();
		else
		{
			Go(195,-735);
			Queue(TEXT("wait behind column"),[=]{return V->Action==Move::Open;});
			Go(120);
		}
		Counter(false);
		Check(TEXT("first opening"),[=]{return V->Blows==1 && A->Health==100;});
		Queue(TEXT("second wind"),[=]{return V->Action==Move::Wind;});
		Tap(EKeys::F); Wait(.55f);
		Check(TEXT("stored interruption"),[=]{return !V->Meter.Full() && V->Action==Move::Open;});
		Counter(false);
		Check(TEXT("shield raised"),[=]{return S->Beat==Vault::Chains && A->Enemies[1].Body.Health && !!A->Enemies[2].Body.Health==Replay;});
		Face(0,0);
		Shot(TEXT("chains"));
		if (bProfile)
		{
			for (int I=1; I<=3; ++I)
			{
				Aim({1100,0,4});
				Tap(EKeys::E);
				Queue(FString::Printf(TEXT("chain swarm %d"),I),[this]{return Age>=2.f;});
				Queue(TEXT("new swarm"),[V]{V->ResetBeat();return true;});
				Wait(1.3f);
			}
		}
		if (Mode==4)
		{
			Go(812,0); Go(1220,-696); Tap(EKeys::X);
			Go(1220,696); Tap(EKeys::X);
		}
		else
		{
			Go(50);
			Queue(TEXT("sight imp"),[=,this]
			{
				PC->SetControlRotation((A->Origin()+A->AimAt(0)-Hero->GetActorLocation()-FVector(0,0,80)).Rotation());
				return Age>.16;
			});
			Tap(EKeys::R);
			Wait(.58f);
			Check(TEXT("echo breaks formation"),[=]{return V->Pinned() && W->Revision()==1;});
			for (int I=0; I<2; ++I)
			{
				Aim(V->Anchor(I)+FVector(0,0,42)); Tap(EKeys::LeftMouseButton); Wait(.36f);
			}
		}
		Check(TEXT("both chains"),[=]{return S->Beat==Vault::Bench && S->Anchors==3;});
		Go(1370);
		Face(0,-16);
		Shot(TEXT("fault"));
		if (Mode==4)
		{
			Book(0);
			Queue(TEXT("commit linear miss"),[=]{H->Decide(false); return true;});
			Check(TEXT("quit during ward return"),[=]{return H->Moving && S->BadPair>=0 && S->Pending==Arena && !S->Forecasts;});
		}
	}
	if (Mode==1 || Mode==5 || Replay)
	{
		if (Mode==5)
		{
			Check(TEXT("resume diagnosis"),[=]{return S->Beat==Vault::Bench && S->BadPair>=0 && S->Pending<0 && S->Anchors==3;});
			Book(2);
			Check(TEXT("miss alongside new pair"),[=]{return H->WardText().Contains(TEXT("Review")) && S->Pair==5;});
			Queue(TEXT("wrong human forecast"),[=]{H->Decide(false);return true;});
			Wait(1.46f);
			Check(TEXT("different reading"),[=]{return S->BadPair==5 && S->Pair==6 && S->Forecasts==0;});
		}
		Book(2);
		if (Mode==5)
		{
			Queue(TEXT("failed write"),[=]
			{
				H->SimulateSaveFailure=true;
				H->Decide(true);
				H->SimulateSaveFailure=false;
				return true;
			});
			Check(TEXT("write refusal local"),[=]{return H->Editing() && !S->Forecasts && H->Unsaved;});
		}
		Shot(TEXT("forecast"));
		Queue(TEXT("submit pair one"),[=]{H->Decide(Mode==5);return true;});
		Check(TEXT("one forecast still sealed"),[=]{return S->Forecasts==1 && S->Beat==Vault::Bench && H->Editing();});
		Queue(TEXT("submit pair two"),[=]{H->Decide(Mode==1);return true;});
		Wait(.43f);
		Check(TEXT("attuned"),[=]{return S->Beat==Vault::Crossing && S->Forecasts==2 && !H->Editing() && S->BadPair==-1;});
		if (Mode==5)
		{
			Go(1440,358);
			Queue(TEXT("land on trap"),[=,this]{Hero->DoMove(0,1); PC->SetControlRotation(FRotator::ZeroRotator);return V->Falls==1;});
			Wait(.8f);
			Queue(TEXT("fall below seam"),[=,this]{Hero->SetActorLocation(A->Origin()+FVector(2200,650,-216));return true;});
			Wait(.8f);
			Check(TEXT("crossing retry only"),[=]{return S->Beat==Vault::Crossing && V->Falls==2 && S->Forecasts==2 && !V->Passed;});
			Tap(EKeys::Tab);
			Check(TEXT("pause keeps fault"),[=,this]{return UGameplayStatics::IsGamePaused(Hero) && W->Editing() && S->Beat==Vault::Crossing;});
			Queue(TEXT("resume play"),[W]{W->Close();return true;});
			Wait(.35f);
		}
		const double Y=Replay ? -360. : 360.;
		Go(1890);
		Go(2250);
		Go(2250,Y);
		Go(2610,Y);
		Go(3070,Y);
		Go(3110);
		Check(TEXT("physical crossing"),[=]{return S->Beat==Vault::LastSwing;});
		Queue(TEXT("projected arc"),[V]{return V->Action==Move::Sweep && V->Timer>.26f;});
		Shot(TEXT("sweep"));
		Dodge();
		Counter(true);
		Check(TEXT("bell reclaimed once"),[=,this]{return S->Beat==Vault::Victory && S->Restored &&
			V->Awards==int(!Replay) && Hero->FirstPerson()==First && S->Forecasts==2;});
		Wait(.54f);
		Tap(EKeys::LeftMouseButton);
		Check(TEXT("repeat hit no loot"),[=]{return V->Awards==int(!Replay);});
		Face(0,8);
		Shot(TEXT("bell"));
		if (Mode!=1) Home();
	}
	Check(TEXT("journal consistent"),[=]{return S->Valid() && !A->Unsaved && !H->Unsaved && (S->Pending==-1 || Mode==4);});
	Queue(TEXT("finish"),[=,this]
	{
		UE_LOG(LogAIAtlas,Display,TEXT("M6_VAULT_OK mode=%d here=%d phase=%d anchors=%d tests=%d won=%d rewards=%d first=%d mirror=%d pending=%d"),
			Mode,S->Here,S->Beat,S->Anchors,S->Forecasts,S->Restored,V->Awards,Hero->FirstPerson(),S->Rematch,S->Pending);
		return true;
	});
}
#endif
