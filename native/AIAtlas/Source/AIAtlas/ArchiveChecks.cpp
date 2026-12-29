#include "AtlasRoute.h"
#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "TurningArchive.h"
#include "BellJournal.h"
#include "EmberStreet.h"
#include "StreetStory.h"
#include "Components/BoxComponent.h"
#include "Kismet/GameplayStatics.h"
#include "UnrealClient.h"

void UAtlasRoute::ArchiveRun(int32 Mode)
{
	using namespace AtlasTrial;
	auto* H = Hero->Hall.Get();
	auto* P = H->Journal->Page.Get();
	auto* S = &P->Archive;
	const FString Right = TEXT("for i in range(count):\n    if i >= limit:\n        print(\"jump\")\n    else:\n        print(\"walk\")");
	const FString Fixed = Right.Replace(TEXT(">="),TEXT(">"));
	auto Check = [this](const TCHAR* Label,TFunction<bool()> Condition)
	{
		Queue(Label,[this,Label,Condition]
		{
			Require(Condition(),Label);
			if (!bFailed) UE_LOG(LogAIAtlas,Display,TEXT("M4_CHECK %s"),Label);
			return true;
		});
	};
	auto Shot = [this](const TCHAR* Title)
	{
		if (!FParse::Param(FCommandLine::Get(),TEXT("AtlasScreens"))) return;
		const FString Name=FString(TEXT("M4-"))+Title;
		Queue(Name,[this,Name]
		{
			if (bFirst) FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir()/(Name+TEXT(".png")),true,false);
			return !bFirst && !FScreenshotRequest::IsScreenshotRequested();
		});
	};
	auto At = [=,this](int N)
	{
		Check(TEXT("stable landing"),[=,this]
		{
			return S->Here==N && S->Pending==-1 && !H->Unsaved && !Hero->Busy() &&
				(N ? H->RoomAtPlayer()==N : Hero->AtWell());
		});
	};
	auto Go = [=,this](int N)
	{
		auto Goal = UTurningArchive::Center(N);
		Walk(Goal.X,Goal.Y,0);
		Wait(.24f);
		At(N);
	};
	auto Lift = [=,this](int N)
	{
		Tap(EKeys::E);
		Wait(.68f);
		At(N);
	};
	auto Book = [=,this](int N)
	{
		Queue(TEXT("open book"),[=,this]
		{
			if (bFirst) Key(EKeys::X,true);
			if (!H->Editing()) { Require(Age<1.f,TEXT("book did not open")); return false; }
			Key(EKeys::X,false);
			Require(H->Desk==N && UGameplayStatics::IsGamePaused(Hero),TEXT("book pause"));
			return true;
		});
	};
	auto Submit = [=,this](FString Text,bool Commit=true)
	{
		Queue(TEXT("runner"),[=,this]
		{
			if (bFirst)
			{
				Require(H->Editing(),TEXT("submit on open panel"));
				if (!Text.IsEmpty())
				{
					H->TypeFixture(Text);
					Require(H->Source()==Text,TEXT("editable source"));
				}
				H->Run(Commit);
			}
			return !H->Job.IsValid();
		});
	};
	auto Leave = [=,this]
	{
		Queue(TEXT("close book"),[=,this]
		{
			H->Close();
			Require(!UGameplayStatics::IsGamePaused(Hero),TEXT("resume"));
			return true;
		});
		Wait(1.12f);
	};

	if (Mode==1 || Mode==2 || Mode==6 || Mode==7)
	{
		Walk(-286,0,0);
		Face(0,-8);
		Queue(TEXT("open well"),[this,P]
		{
			if (!(P->StreetFlags & Street::Visited))
			{
				Hero->StreetScene->Listen();
				Hero->StreetScene->Speak(TEXT("demon destructo"));
				Hero->StreetScene->Listen();
				Hero->StreetScene->Speak(TEXT("moonlight"));
			}
			return true;
		});
		Tap(EKeys::X);
		Wait(.32f);
		Check(TEXT("opened seal and companion"),[P]{return (P->StreetFlags & Street::Visited) && (P->StreetFlags & Street::Following);});
		Lift(Landing);
		Face(0,-5);
		Shot(TEXT("landing"));
		if (Mode==7)
		{
			Go(Loops);
			Book(Loops);
			Submit({});
			Check(TEXT("free count miss"),[=]{return H->LastRun.Status==Outcome::Length && !S->Remedy && !S->Clears;});
			Leave();
			Go(Landing);
			Go(Prism);
			Book(Prism);
			Submit({});
			Check(TEXT("free threshold miss"),[=]{return H->LastRun.Input.Limit==5 && !S->Remedy && !S->Clears;});
			Leave();
			Go(Landing);
			Lift(Town);
		}
		else
		{
			Go(Ring);
			Face(0,2);
			Shot(TEXT("ring"));
			Book(Ring);
			if (Mode==1)
			{
				Submit(Right);
				Check(TEXT("direct pass without tour"),[=]{return H->Editing() && S->Clears==Bit(Ring) && !S->Remedy;});
				Shot(TEXT("direct"));
				Submit(Right);
				Check(TEXT("repeat idempotent"),[=]{return S->Clears==Bit(Ring);});
				Leave();
				Lift(Landing);
				Lift(Town);
			}
			else if (Mode==2)
			{
				Submit(TEXT("for i in range(count)"));
				Check(TEXT("syntax local"),[=]{return H->Problem && H->LastRun.Line==1 && !S->Remedy && H->Editing();});
				Check(TEXT("stale and cancelled"),[=]
				{
					H->Run(true);
					H->TypeFixture(FArchiveSave().Steps);
					if (H->Job) return false;
					H->Run(true);
					H->Cancel();
					H->Run(true);
					H->Deadline=0;
					H->Poll(0);
					return H->Problem && !H->Job && !S->Remedy && H->Editing();
				});
				Submit({},false);
				Check(TEXT("preview stays local"),[=]{return H->LastRun.Status==Outcome::Length && !S->Remedy && H->Editing();});
				Shot(TEXT("preview"));
				Submit({});
				Check(TEXT("quit during rotation"),[=]
				{
					return S->Here==Ring && S->Pending==Loops && S->From==Ring && S->Remedy==Loops &&
						S->MissCount==3 && S->Emitted==4 && H->Rotating && H->Moving && !H->Editing();
				});
			}
			else
			{
				Check(TEXT("lost journal write stays local"),[=]
				{
					H->SimulateSaveFailure=true;
					H->Run(true);
					H->SimulateSaveFailure=false;
					return !H->Job && S->Pending==-1 && H->Editing() && H->Problem && !S->Remedy;
				});
				Queue(TEXT("missing workshop"),[H]{ H->SimulateMissing=true; return true; });
				Submit({});
				Wait(1.45f);
				At(Landing);
				Check(TEXT("fallback keeps evidence"),[=]{ H->SimulateMissing=false; return S->Remedy==Loops && S->MissCount==3; });
				Lift(Town);
			}
		}
	}
	if (Mode==3)
	{
		At(Loops);
		Check(TEXT("resume count once"),[=]
		{
			return S->Steps==FArchiveSave().Steps && S->Remedy==Loops && S->Variant==2 &&
				Next(Loops,S->Practice).Count!=S->MissCount && H->Span[0]==0;
		});
		Face(0,3);
		Shot(TEXT("loops"));
		Book(Loops);
		Submit(TEXT("for i in range(count):\n    cast(\"chime\")"));
		Check(TEXT("practice separate from trial"),[=]{return S->Clears==Bit(Loops) && S->Remedy==Loops;});
		Queue(TEXT("orbit"),[H]{ H->Replay(false); return true; });
		Wait(1.5f);
		Check(TEXT("west bridge unfolded"),[=]{return H->Span[0]==1 && H->Drawbridges[0]->IsCollisionEnabled();});
		Face(55,-12);
		Shot(TEXT("west"));
		Go(Ring);
		Book(Ring);
		Shot(TEXT("retry"));
		Queue(TEXT("reduce motion"),[S]{S->Reduced=true;return true;});
		Submit(Fixed);
		Check(TEXT("equality fade"),[=]{return H->Moving && !H->Rotating && S->MissIndex==S->MissLimit && S->Pending==Prism;});
		Wait(.85f);
		At(Prism);
		Check(TEXT("count retained"),[=]{return S->Remedy==Prism && S->Clears==Bit(Loops);});
	}
	if (Mode==4)
	{
		At(Prism);
		Check(TEXT("resume after arrival"),[=]{return S->Reduced && S->Steps==Fixed && S->Remedy==Prism && S->Variant==3;});
		Face(0,0);
		Shot(TEXT("prism"));
		Lift(Landing);
		Lift(Town);
		Lift(Landing);
		Go(Prism);
		Book(Prism);
		Submit(TEXT("if heat >= 5:\n    print(\"jump\")\nelse:\n    print(\"walk\")"));
		Leave();
		Check(TEXT("both bridges open"),[=]{return S->Clears==3 && H->Span[0]==1 && H->Span[1]==1;});
		Go(Ring);
		Queue(TEXT("fall"),[this]{Hero->SetActorLocation(FVector(22200,-880,-240));return true;});
		Wait(.4f);
		At(Ring);
		Check(TEXT("fall preserves lesson"),[=]{return S->Remedy==Prism && S->Clears==3;});
		Book(Ring);
		Shot(TEXT("equality"));
		Submit(Right);
		Check(TEXT("fresh trial opens seal"),[=]{return S->Clears==7 && S->Remedy==0 && H->LastRun.Input.Count==2;});
		Leave();
		Go(Ward);
		Face(0,-5);
		Shot(TEXT("vault"));
		Book(Ward);
		Submit({});
		Check(TEXT("linear ward incomplete"),[=]{ H->Decide(true); return H->Trained && H->Model.Correct<8 && S->Clears==7 && S->Reading==4; });
		Queue(TEXT("adjust width"),[S]{S->Width=2;return true;});
		Submit({});
		Shot(TEXT("ward"));
		Check(TEXT("prediction distinct from action"),[=]
		{
			H->Decide(true);
			if (S->Clears!=7 || S->Reading!=4 || H->Model.Correct!=8) return false;
			H->Decide(false);
			return S->Clears==15 && S->Reading==5;
		});
		Leave();
		Go(Ring);
	}
	if (Mode==5)
	{
		At(Ring);
		Check(TEXT("reload victory"),[=]{return S->Clears==15 && S->Steps==Right && S->Reading==5 &&
			S->Width==2 && S->Reduced && H->Span[0]==1 && H->Span[1]==1;});
		Lift(Landing);
		Lift(Town);
	}
	Check(TEXT("street and journal retained"),[=]{return (P->StreetFlags & Street::Following) && !H->Unsaved && S->Valid();});
	Queue(TEXT("finish"),[=]
	{
		UE_LOG(LogAIAtlas,Display,TEXT("M4_ARCHIVE_OK mode=%d here=%d pending=%d clears=%d retry=%d remedy=%d flags=%d echo=%d count=%d"),
			Mode,S->Here,S->Pending,S->Clears,S->Variant,S->Remedy,P->StreetFlags,P->Revision,P->Count);
		return true;
	});
}
#endif
