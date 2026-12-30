#include "BellWorkshop.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Aqueduct.h"
#include "TrapVault.h"
#include "AqueductRules.h"
#include "Async/Async.h"
#include "BellJournal.h"
#include "StreetStory.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/GameViewportClient.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Sound/SoundWave.h"
#include "UObject/ConstructorHelpers.h"
#include "Widgets/SWidget.h"

struct FBellRun
{
	uint64 ID;
	FString Source;
	int32 Count;
	bool Restore;
	std::atomic<bool> Cancelled{false}, Done{false}, Stopped{false};
	std::array<BellScript::Result, BellScript::MaxTargets> Results{};
};

UBellWorkshop::UBellWorkshop()
{
	static ConstructorHelpers::FObjectFinder<USoundWave> Sound(TEXT("/Game/Atlas/Audio/S_FestivalBell"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Tube(TEXT("/Engine/BasicShapes/Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Gold(TEXT("/Game/Atlas/Blockout/M_gold"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> LitMat(TEXT("/Game/Atlas/Blockout/M_foam"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Wood(TEXT("/Game/Atlas/Blockout/M_umber"));
	Chime = Sound.Object;
	Cylinder = Tube.Object;
	Globe = Sphere.Object;
	Beam = Cube.Object;
	Brass = Gold.Object;
	Glow = LitMat.Object;
	Timber = Wood.Object;
}

APlayerController* UBellWorkshop::OwnerPC() const { return CastChecked<APlayerController>(GetOwner()); }

void UBellWorkshop::BeginPlay()
{
	Super::BeginPlay();
	if (!OwnerPC()->IsLocalController() || !GetWorld()->GetMapName().EndsWith(TEXT("L_Emberfall"))) return;
	Journal = GetWorld()->GetGameInstance()->GetSubsystem<UBellJournal>();
	Journal->Load();
	BuildRack();
	Ticker = FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateUObject(this, &UBellWorkshop::Advance));
#if !UE_BUILD_SHIPPING
	FString Directory;
	bVerify = FParse::Param(FCommandLine::Get(), TEXT("AtlasSpellTest")) &&
		FParse::Param(FCommandLine::Get(), TEXT("RenderOffscreen")) &&
		FParse::Value(FCommandLine::Get(), TEXT("UserDir="), Directory) && !Directory.IsEmpty();
	TestTime = FPlatformTime::Seconds();
#endif
	if (!Journal->Page->Preset.IsEmpty()) Submit(true);
	else Inform(TEXT("Tab   /   Loop workshop"));
}

void UBellWorkshop::EndPlay(const EEndPlayReason::Type Reason)
{
	if (Ticker.IsValid()) FTSTicker::GetCoreTicker().RemoveTicker(Ticker);
	if (Book)
	{
		Store();
		if (GetWorld()->GetGameViewport()) GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Book.ToSharedRef());
	}
	Book.Reset();
	Forget();
	if (Rack) Rack->Destroy();
	Super::EndPlay(Reason);
}

bool UBellWorkshop::RemembersArin() const { return Journal && (Journal->Page->StreetFlags & Street::Missing); }
int32 UBellWorkshop::BellCount() const { return FieldCount ? FieldCount : Journal->Page->Count; }
bool UBellWorkshop::SwarmPractice() const
{
	const auto* Hero=Cast<AAIAtlasCharacter>(OwnerPC()->GetPawn());
	return Hero && Hero->VaultFight && Hero->VaultFight->Active();
}
bool UBellWorkshop::FieldPractice() const { return FieldCount>0; }
int32 UBellWorkshop::Revision() const { return Journal->Page->Revision; }
const FString& UBellWorkshop::Draft() const { return Journal->Page->Draft; }
bool UBellWorkshop::Running() const { return Pending.IsValid() || bPreviewing; }
bool UBellWorkshop::CanEquip() const { return bApproved && !Running(); }

void UBellWorkshop::Inform(const FString& Message, bool Problem)
{
	Info = Message;
	bProblem = Problem;
	CueUntil = GetWorld()->GetTimeSeconds() + 3.5;
}

void UBellWorkshop::Open()
{
	if (!Journal || Book || EchoIndex < EchoTotal || UGameplayStatics::IsGamePaused(this)) return;
	auto* Hero = Cast<AAIAtlasCharacter>(OwnerPC()->GetPawn());
	auto* View = GetWorld()->GetGameViewport();
	if (!Hero || Hero->Busy() || !View || !OwnerPC()->SetPause(true)) return;
	Hero->SprintOff();
	Hero->FocusOff();
	Hero->StopJumping();
	OwnerPC()->FlushPressedKeys();
	if (SwarmPractice()) FieldCount=Vault::Swarm(Journal->Page->Archive.Rematch);
	else if (Hero->Waterway && Hero->Waterway->Active()) FieldCount=FMath::Max(1,Hero->Waterway->Cages());
	Book = MakeBook();
	View->AddViewportWidgetContent(Book.ToSharedRef(), 100);
	OwnerPC()->SetInputMode(FInputModeUIOnly().SetWidgetToFocus(Book).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock));
	OwnerPC()->bShowMouseCursor = true;
	Inform(Journal->ReadOnly ? TEXT("Save unavailable. Practice is still open.") :
		Journal->Recovered ? TEXT("Recovered the previous page. Check your draft.") :
		SwarmPractice() ? TEXT("Each chime staggers one imp. Prepare a loop for the whole swarm.") :
		FieldCount ? TEXT("Send one chime to each moving lock. The next row changes.") :
		TEXT("Ring once for each bell. Try another row after your first run."));
}

void UBellWorkshop::Store()
{
	if (!Journal->Write()) Inform(TEXT("Session only. Could not save this page."), true);
}

void UBellWorkshop::Close()
{
	if (!Book) return;
	if (Running()) Cancel();
	GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Book.ToSharedRef());
	Book.Reset();
	OwnerPC()->bShowMouseCursor = false;
	OwnerPC()->SetInputMode(FInputModeGameOnly());
	OwnerPC()->FlushPressedKeys();
	OwnerPC()->SetPause(false);
	CueUntil = 0;
	FieldCount = 0;
	UpdateRack();
	Store();
}

void UBellWorkshop::Forget()
{
	if (Pending) Pending->Cancelled.store(true);
	Pending.Reset();
	++Request;
	bPreviewing = bApproved = bHasTrace = false;
	Preview = 0;
	Output.Reset();
}

void UBellWorkshop::Cancel()
{
	Forget();
	Inform(TEXT("Cancelled. Your draft is safe."));
}

void UBellWorkshop::Edit(FString Source)
{
	if (!Book) return;
	Source.ReplaceInline(TEXT("\r\n"), TEXT("\n"));
	if (Source == Draft()) return;
	Forget();
	if (Source.Len() > BellScript::MaxSource)
	{
		Inform(TEXT("300 characters maximum. Shorten your edit."), true);
		return;
	}
	Journal->Page->Draft = MoveTemp(Source);
	Inform(TEXT("Run the edited loop to check it."));
}

void UBellWorkshop::Choose(int32 Count)
{
	if (!Book || Count < 1 || Count > BellScript::MaxTargets || Count == BellCount()) return;
	Forget();
	if (FieldCount) FieldCount=Count;
	else { Journal->Page->Count = Count; UpdateRack(); }
	Inform(FString::Printf(TEXT("The row now holds %d bells. Run the same spell."), Count));
}

void UBellWorkshop::Run(bool Step)
{
	if (!Book || Pending) return;
	bStep = Step;
	if (Step && bHasTrace && bPreviewing)
	{
		Next = 0;
		return;
	}
	Forget();
	Inform(TEXT("Checking your loop..."));
	Submit(false);
}

void UBellWorkshop::Submit(bool Restore)
{
	auto Job = MakeShared<FBellRun, ESPMode::ThreadSafe>();
	Job->ID = ++Request;
	Job->Count = BellCount();
	Job->Source = Restore ? Journal->Page->Preset : Draft();
	Job->Restore = Restore;
	Pending = Job;
	Deadline = FPlatformTime::Seconds() + 5;
#if !UE_BUILD_SHIPPING
	if (bStall) return;
	if (bStop) { Job->Stopped.store(true); return; }
#endif
	// Jobs own their snapshot. No UObject, UI, save or world access on this thread.
	Async(EAsyncExecution::ThreadPool, [Job]
	{
		FTCHARToUTF8 Bytes(*Job->Source, Job->Source.Len());
		const std::string_view Code(Bytes.Get(), Bytes.Length());
		for (int N = 1; N <= BellScript::MaxTargets; ++N)
		{
			if (Job->Cancelled.load()) return;
			Job->Results[N-1] = BellScript::Evaluate(Code, N);
		}
		Job->Done.store(true);
	});
}

void UBellWorkshop::Receive()
{
	if (!Pending) return;
	if (Pending->ID != Request || Pending->Count != BellCount() ||
		Pending->Source != (Pending->Restore ? Journal->Page->Preset : Draft()))
	{
		Forget();
		Inform(TEXT("Discarded a stale reply. Run again."), true);
		return;
	}
	if (Pending->Stopped.load() || FPlatformTime::Seconds() >= Deadline)
	{
		const bool Stopped = Pending->Stopped.load();
		Forget();
		Inform(Stopped ? TEXT("Runner unavailable. Retry or return to town.") :
			TEXT("Timed out after 5 seconds. Retry or return to town."), true);
		UE_LOG(LogAIAtlas, Display, TEXT("BELLS_TECHNICAL %s"), Stopped ? TEXT("stopped") : TEXT("timeout"));
		return;
	}
	if (!Pending->Done.load()) return;
	auto Job = MoveTemp(Pending);
	if (Job->Restore)
	{
		for (int N = 1; N <= BellScript::MaxTargets; ++N)
			if (!Job->Results[N-1].ValidFor(N)) { Inform(TEXT("Recheck the saved preset."), true); return; }
		Equipped = Job->Results;
		bPrepared = true;
		Inform(TEXT("Echo ready   /   Q"));
		return;
	}
	Checked = Job->Results;
	const auto& Trace = Checked[BellCount()-1];
	if (Trace.Error)
	{
		Inform(FString::Printf(TEXT("Line %d   %s"), Trace.Line, ANSI_TO_TCHAR(Trace.Error)), true);
		return;
	}
	if (Trace.Pulses < 0 || Trace.Pulses > BellScript::MaxTrips || Trace.Text.back() != 0)
	{
		Inform(TEXT("Invalid response. Nothing played."), true);
		return;
	}
	for (int N = 0; N < Trace.Pulses; ++N)
		if (Trace.Events[N] != BellScript::Action::Chime) { Inform(TEXT("Unknown action."), true); return; }
	Output = ANSI_TO_TCHAR(Trace.Text.data());
	bHasTrace = bPreviewing = true;
	Next = 0;
}

void UBellWorkshop::FinishPractice()
{
	bPreviewing = false;
	if (Preview != BellCount())
	{
		if (FieldCount)
		{
			Inform(FString::Printf(TEXT("%d targets, %d pulses. Change the range before equipping."),FieldCount,Preview),true);
			return;
		}
		Inform(Preview < BellCount() ? FString::Printf(TEXT("Bell %d stayed silent. Check the range."), Preview+1) :
			FString::Printf(TEXT("Spark %d has no bell. Check the range."), BellCount()+1), true);
		return;
	}
	for (int N : {3, 2, 4, 1, 5, 6})
	{
		if (!Checked[N-1].ValidFor(N))
		{
			Inform(FString::Printf(TEXT("That row works. Try %d bells with the same loop."), N));
			return;
		}
	}
	bApproved = true;
	Inform(SwarmPractice() ? TEXT("All rows match. Equip Echo for the swarm.") : FieldCount ? TEXT("All rows match. Equip Echo and aim at the cages.") :
		TEXT("Every row matches. Equip Echo to carry this spell into town."));
}

void UBellWorkshop::Equip()
{
	if (!Book || !CanEquip()) return;
	auto* Page = Journal->Page.Get();
	if (Page->Preset != Draft() || !bPrepared)
	{
		if (Page->Revision == MAX_int32) return;
		Page->Preset = Draft();
		++Page->Revision;
	}
	Equipped = Checked;
	bPrepared = true;
	Inform(SwarmPractice() ? TEXT("Equipped. Aim at the swarm and press R.") : FieldCount ? TEXT("Equipped. Aim at the moving locks and press R.") :
		TEXT("Echo equipped. Return to town and press Q near the rack."));
	Store();
}

// The Archive has its own draft. Only an explicit equip may replace the carried preset.
bool UBellWorkshop::EquipFromArchive(const FString& Source)
{
	if (Pending || Book || !Journal || Journal->Page->Revision==MAX_int32) return false;
	FTCHARToUTF8 Bytes(*Source,Source.Len());
	FVariants Results{};
	for (int N=1; N<=BellScript::MaxTargets; ++N)
	{
		Results[N-1]=BellScript::Evaluate({Bytes.Get(),static_cast<size_t>(Bytes.Length())},N);
		if (!Results[N-1].ValidFor(N)) return false;
	}
	if (Journal->Page->Preset!=Source)
	{
		Journal->Page->Preset=Source;
		++Journal->Page->Revision;
	}
	Equipped=Results;
	bPrepared=true;
	return true;
}
