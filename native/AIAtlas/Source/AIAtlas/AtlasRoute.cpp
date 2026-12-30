#include "AtlasRoute.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "InputKeyEventArgs.h"
#include "Engine/LocalPlayer.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "Misc/FileHelper.h"

UAtlasRoute::UAtlasRoute()
{
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.TickGroup = TG_PostPhysics;
	PrimaryComponentTick.bTickEvenWhenPaused=FParse::Param(FCommandLine::Get(),TEXT("AtlasPlayer"));
}

#if !UE_BUILD_SHIPPING
void UAtlasRoute::Require(bool Passed, const TCHAR* Label)
{
	if (Passed || bFailed) return;
	bFailed = true;
	UE_LOG(LogAIAtlas, Error, TEXT("ATLAS_FAIL %s lap=%d step=%s position=%s"), Label, Lap,
		*Steps[Index].Label, *Hero->GetActorLocation().ToString());
	FPlatformMisc::RequestExitWithStatus(false, 1);
}

void UAtlasRoute::Queue(const FString& Label, TFunction<bool()> Step)
{
	Steps.Add({Label, MoveTemp(Step)});
}

void UAtlasRoute::Wait(float Seconds)
{
	Queue(TEXT("settle"), [this, Seconds] { return Age >= Seconds; });
}

void UAtlasRoute::Key(FKey K, bool Press)
{
	PC->InputKey(FInputKeyEventArgs(nullptr, FInputDeviceId::CreateFromInternalId(0), K,
		Press ? IE_Pressed : IE_Released, Press ? 1.f : 0.f, false, FPlatformTime::Cycles64()));
}

void UAtlasRoute::Tap(FKey K)
{
	Queue(K.ToString(), [this, K]
	{
		if (bFirst) Key(K, true);
		if (Age < 0.085f) return false;
		Key(K, false);
		return true;
	});
}

void UAtlasRoute::Face(double Yaw, double Pitch)
{
	Queue(TEXT("look"), [this, Yaw, Pitch]
	{
		const FRotator Goal(Pitch, Yaw, 0);
		PC->SetControlRotation(FMath::RInterpTo(PC->GetControlRotation(), Goal, Delta, 12.f));
		if (Age < 0.38f) return false;
		PC->SetControlRotation(Goal);
		return true;
	});
}

void UAtlasRoute::Walk(double X, double Y, double Floor, bool Sprint, bool ContinueSprint)
{
	Queue(FString::Printf(TEXT("walk %.0f,%.0f"), X, Y), [this, X, Y, Floor, Sprint, ContinueSprint]
	{
		// Keep long replays independent of desktop modifier changes. Challenges still exercise the key mapping.
		const bool Replay = bProfile || FrameLimit > 0;
		if (Sprint && Replay)
		{
			auto* Input = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer());
			Input->InjectInputForAction(Hero->GetSprintAction(), FInputActionValue(true), {}, {});
		}
		else if (bFirst && Sprint && !Hero->Sprinting()) Key(EKeys::LeftShift, true);
		const FVector Here = Hero->GetActorLocation();
		const FVector Offset(X-Here.X, Y-Here.Y, 0);
		const double Range = Offset.Size();
		if (Range < 22)
		{
			if (Hero->Busy() || !Hero->GetCharacterMovement()->IsMovingOnGround()) return false;
			if (Sprint)
			{
				Require(Hero->Sprinting(), TEXT("shift mapping"));
				if (!ContinueSprint && !Replay) Key(EKeys::LeftShift, false);
			}
			const double Feet = Here.Z - Hero->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
			Require(FMath::Abs(Feet - Floor) < 13, TEXT("landing height"));
			return true;
		}
		if (Range > 75)
		{
			FRotator View = Offset.Rotation();
			View.Pitch = -12;
			PC->SetControlRotation(FMath::RInterpTo(PC->GetControlRotation(), View, Delta, 7.f));
		}
		const FRotator Flat(0, PC->GetControlRotation().Yaw, 0);
		const FVector Local = Flat.UnrotateVector(Offset.GetSafeNormal()) * FMath::Clamp(Range / 185., 0.18, 1.);
		Hero->DoMove(Local.Y, Local.X);
		return false;
	});
}

void UAtlasRoute::Challenges()
{
	Face(0, 0);
	Queue(TEXT("sprint start"), [this]
	{
		if (bFirst) Key(EKeys::LeftShift, true);
		Hero->DoMove(0, 1);
		return Age > .23f;
	});
	Queue(TEXT("moving swap"), [this]
	{
		if (bFirst)
		{
			SavedTarget = Hero->Target().ImpactPoint;
			Key(EKeys::V, true);
		}
		Hero->DoMove(0, 1);
		if (Age < .10f) return false;
		Require(Hero->FirstPerson() && Hero->Sprinting() && Hero->GetVelocity().X > 490
			&& Hero->Target().bBlockingHit && Hero->Target().ImpactPoint.Equals(SavedTarget, 3), TEXT("sprint target"));
		Key(EKeys::V, false);
		Key(EKeys::LeftShift, false);
		return true;
	});
	Tap(EKeys::V);
	Walk(-285, 0, 0);
	Tap(EKeys::X);
	Queue(TEXT("well"), [this] { Require(!Hero->Notice().IsEmpty(), TEXT("well interaction")); return true; });
	Walk(-540, 950, 0);
	Walk(800, 950, 360);
	Walk(1025, 1105, 360);
	Face(0);
	Tap(EKeys::SpaceBar);
	Wait(0.85f);
	Queue(TEXT("low eave"), [this]
	{
		Require(!Hero->Busy() && FMath::Abs(Hero->GetActorLocation().Z - 458) < 10, TEXT("low eave blocked"));
		return true;
	});
	Walk(840, 1090, 360);
	Face(90);
	Tap(EKeys::SpaceBar);
	Queue(TEXT("missed jump"), [this]
	{
		Require(Hero->GetVelocity().Z > 0, TEXT("jump launched"));
		return true;
	});
	Walk(840, 1670, 0);
	Face(180);
	Queue(TEXT("run west"), [this] { Hero->DoMove(0, 1); return Age > 0.18f; });
	Tap(EKeys::LeftControl);
	Queue(TEXT("dodge"), [this] { Require(Hero->Busy(), TEXT("dodge started")); return true; });
	Wait(0.45f);
	Queue(TEXT("recovered"), [this]
	{
		Require(!Hero->Busy() && Hero->GetActorLocation().X < 535, TEXT("dodge travel"));
		UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_EDGE_OK well low_eave missed_jump dodge recovery"));
		return true;
	});
	Walk(-580, 1580, 0, true, true);
	Walk(-1030, 0, 0, true);
}

void UAtlasRoute::Shooting()
{
	if (Lap == 1 && !FParse::Param(FCommandLine::Get(), TEXT("AtlasCleanRoute")))
	{
		Walk(1810, 720, 480);
		Face(12, 0);
		Queue(TEXT("wall"), [this]
		{
			const FHitResult Aim = Hero->Target();
			Require(Aim.GetActor() && Aim.GetActor()->ActorHasTag(TEXT("Cover")), TEXT("occluded ray"));
			return true;
		});
		Tap(EKeys::LeftMouseButton);
		Queue(TEXT("blocked shot"), [this]
		{
			Require(Hero->LastImpact().X < 2051 && Hero->CastCount() == 1 && !Hero->DropCount(), TEXT("wall stopped spark"));
			return true;
		});
	}
	Walk(1560, 950, 480);
	Face(0, 0);
	Queue(TEXT("aim"), [this]
	{
		if (bFirst) Key(EKeys::RightMouseButton, true);
		if (Age < .4f) return false;
		const auto Aim = Hero->Target();
		UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_AIM focus=%d hit=%s tags=%s ray=%s -> %s impact=%s"),
			Hero->Focusing(), *GetNameSafe(Aim.GetActor()),
			Aim.GetActor() ? *FString::JoinBy(Aim.GetActor()->Tags, TEXT(","), [](FName Tag){ return Tag.ToString(); }) : TEXT("none"),
			*Aim.TraceStart.ToString(), *Aim.TraceEnd.ToString(), *Aim.ImpactPoint.ToString());
		Require(Hero->BellHit(Aim) && Hero->Focusing(), TEXT("acquired bell"));
		SavedTarget = Aim.ImpactPoint;
		BeforeCast = Hero->CastCount();
		return true;
	});
	Tap(EKeys::V);
	Wait(.5f);
	Queue(TEXT("focus swap"), [this]
	{
		Require(Hero->FirstPerson() && Hero->Focusing() &&
			Hero->Target().ImpactPoint.Equals(SavedTarget, 1), TEXT("aim retained"));
		return true;
	});
	Tap(EKeys::LeftMouseButton);
	Tap(EKeys::V);
	Tap(EKeys::LeftMouseButton);
	Queue(TEXT("cooldown"), [this]
	{
		Require(!Hero->FirstPerson() && Hero->CastCount() == BeforeCast + 1, TEXT("swap cooldown"));
		Key(EKeys::RightMouseButton, false);
		return true;
	});
	Wait(.6f);
	Tap(EKeys::LeftMouseButton);
	Wait(.5f);
	Queue(TEXT("ladder"), [this]
	{
		Require(Hero->CastCount() == BeforeCast+2 && Hero->LastImpact().X > 2800
			&& Hero->LadderReady() && Hero->DropCount() == 1, TEXT("single release"));
		if (Lap == 1) UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_SPARK_OK swap focus cooldown repeat drops=1"));
		return true;
	});
}

void UAtlasRoute::Circuit()
{
	if (!bProfile && Lap % 3 == 2)
	{
		Walk(-450, 365, 0);
		Walk(1570, 365, 0, true);
		Face(90, 20);
		Tap(EKeys::X);
		Wait(1.5f);
		Queue(TEXT("shortcut"), [this]
		{
			Require(Hero->GetActorLocation().Z > 565 && Hero->LadderReady(), TEXT("ladder traversal"));
			UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_SHORTCUT_OK lap=%d"), Lap);
			return true;
		});
	}
	else
	{
		Walk(-560, 950, 0, true);
		Walk(1025, 950, 360, true);
		Face(0);
		Tap(EKeys::SpaceBar);
		Wait(0.50f);
		Queue(TEXT("mantle"), [this]
		{
			Require(Hero->GetActorLocation().Z > 565 && !Hero->Busy(), TEXT("mantled roof"));
			return true;
		});
	}
	Shooting();
	Walk(1700, 1350, 480);
	Walk(2450, 1350, 0);
	Walk(2450, -950, 0, true, true);
	Walk(800, -950, -240, true, true);
	Walk(-1050, -950, 0, true);
	Walk(-1030, 0, 0);
	Face(0);
}

void UAtlasRoute::TickComponent(float Dt, ELevelTick Type, FActorComponentTickFunction* TickFn)
{
	Super::TickComponent(Dt, Type, TickFn);
	if (bFailed) return;
	Delta = Dt;
	if (!Hero)
	{
		Hero = CastChecked<AAIAtlasCharacter>(GetOwner());
		PC = CastChecked<APlayerController>(Hero->GetController());
		FParse::Value(FCommandLine::Get(), TEXT("AtlasLaps="), Count);
		Count = FMath::Clamp(Count, 1, 30);
		PrepareEvidence();
		Wait(FrameLimit > 0 ? 3.4f : 0.75f);
		int32 Mode = 0;
		const bool VaultTest = FParse::Value(FCommandLine::Get(),TEXT("AtlasVault="),Mode);
		const bool FieldTest = !VaultTest && FParse::Value(FCommandLine::Get(),TEXT("AtlasWater="),Mode);
		const bool ArchiveTest = !VaultTest && !FieldTest && FParse::Value(FCommandLine::Get(),TEXT("AtlasArchive="),Mode);
		const bool PlayerTest=FParse::Param(FCommandLine::Get(),TEXT("AtlasPlayer")) && FParse::Value(FCommandLine::Get(),TEXT("Journey="),Mode);
		if (PlayerTest || VaultTest || FieldTest || ArchiveTest || FParse::Value(FCommandLine::Get(), TEXT("AtlasStreet="), Mode))
		{
			FString Directory;
			Require(Mode>=1 && Mode<=(PlayerTest ? 6 : VaultTest ? 7 : FieldTest ? 7 : ArchiveTest ? 7 : 3) && FParse::Param(FCommandLine::Get(), TEXT("RenderOffscreen")) &&
				FParse::Value(FCommandLine::Get(), TEXT("UserDir="), Directory) && !Directory.IsEmpty() &&
				Hero->StreetScene != nullptr && Hero->Hall != nullptr, TEXT("offscreen test profile"));
			if (bFailed) return;
			Count = 0;
			PrimaryComponentTick.bTickEvenWhenPaused = true;
			if (PlayerTest) PlayerRun(Mode);
			else if (VaultTest) VaultRun(Mode);
			else if (FieldTest) WaterRun(Mode);
			else if (ArchiveTest) ArchiveRun(Mode);
			else StreetRun(Mode);
		}
		else if (!FParse::Param(FCommandLine::Get(), TEXT("AtlasCleanRoute"))) Challenges();
	}
	Sample();
	if (Index == Steps.Num())
	{
		if (Lap) UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_LAP_OK %d"), Lap);
		if (Lap >= Count)
		{
			if (bProfile && !FFileHelper::SaveStringToFile(Samples, *(Output / TEXT("frames.csv")), FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM))
				UE_LOG(LogAIAtlas, Error, TEXT("ATLAS_FAIL writing timings"));
			if (FrameLimit > 0 && Frames != FrameLimit)
				UE_LOG(LogAIAtlas, Error, TEXT("ATLAS_FAIL incomplete capture %d/%d"), Frames, FrameLimit);
			UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_ROUTE_OK laps=%d frames=%d"), Lap, Frames);
			SetComponentTickEnabled(false);
			FPlatformMisc::RequestExit(false);
			return;
		}
		Steps.Reset();
		Index = 0;
		++Lap;
		Circuit();
	}
	bFirst = Age == 0;
	Age += FMath::Max(Delta,.0001f);
	if (Steps[Index].Advance())
	{
		++Index;
		Age = 0;
	}
	else Require(Age < 12, TEXT("step timeout"));
}
#endif
