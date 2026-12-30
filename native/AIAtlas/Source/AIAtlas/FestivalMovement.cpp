#include "AIAtlasCharacter.h"
#include "EmberStreet.h"
#include "TurningArchive.h"
#include "Aqueduct.h"
#include "TrapVault.h"
#include "AIAtlas.h"
#include "AtlasRoute.h"
#include "BellWorkshop.h"
#include "Components/CapsuleComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "Engine/LocalPlayer.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "Kismet/GameplayStatics.h"

void AAIAtlasCharacter::BeginPlay()
{
	Super::BeginPlay();
	GetCharacterMovement()->MaxWalkSpeed = 500;
	GetCharacterMovement()->JumpZVelocity = 420;
	BeginFestival();
	TArray<AActor*> Wells;
	UGameplayStatics::GetAllActorsWithTag(this, TEXT("Well"), Wells);
	if (!Wells.IsEmpty()) Well = Wells[0];
	if (Well.IsValid() && IsLocallyControlled() && GetWorld()->GetMapName().EndsWith(TEXT("L_Emberfall")))
	{
		StreetScene = NewObject<UEmberStreet>(this);
		StreetScene->RegisterComponent();
		StreetScene->Start(this, Chime);
		Dress();
		Waterway = NewObject<UAqueduct>(this);
		Waterway->RegisterComponent();
		Waterway->Start(this,Chime);
		Hall = NewObject<UTurningArchive>(this);
		Hall->RegisterComponent();
		VaultFight = NewObject<UTrapVault>(this);
		VaultFight->RegisterComponent();
		VaultFight->Start(this);
		Hall->Start(this,Chime);
	}
#if !UE_BUILD_SHIPPING
	if (IsLocallyControlled() && FParse::Param(FCommandLine::Get(), TEXT("AtlasRoute")))
	{
		NewObject<UAtlasRoute>(this)->RegisterComponent();
	}
#endif
}

void AAIAtlasCharacter::BindFestival(UEnhancedInputComponent* Input)
{
	auto* PC = Cast<APlayerController>(GetController());
	auto* Subsystem = PC ? ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()) : nullptr;
	if (!Subsystem) return;
	if (FestivalControls) Subsystem->RemoveMappingContext(FestivalControls);
	FestivalControls = NewObject<UInputMappingContext>(this);
	using FCallback = void (AAIAtlasCharacter::*)();
	auto Bind = [&](FName Name, FKey Key, FKey Pad, FCallback Press, FCallback Release = nullptr)
	{
		auto* Action = NewObject<UInputAction>(FestivalControls, Name);
		Action->ValueType = EInputActionValueType::Boolean;
		FestivalControls->MapKey(Action, Key);
		FestivalControls->MapKey(Action, Pad);
		Input->BindAction(Action, ETriggerEvent::Started, this, Press);
		if (Release)
		{
			Input->BindAction(Action, ETriggerEvent::Completed, this, Release);
			Input->BindAction(Action, ETriggerEvent::Canceled, this, Release);
		}
		return Action;
	};
	SprintAction = Bind(TEXT("Sprint"), EKeys::LeftShift, EKeys::Gamepad_LeftThumbstick, &AAIAtlasCharacter::SprintOn, &AAIAtlasCharacter::SprintOff);
	Bind(TEXT("Dodge"), EKeys::LeftControl, EKeys::Gamepad_FaceButton_Right, &AAIAtlasCharacter::Dodge);
	Bind(TEXT("Interact"), EKeys::X, EKeys::Gamepad_FaceButton_Left, &AAIAtlasCharacter::Interact);
	Bind(TEXT("ArchiveLift"), EKeys::E, EKeys::Gamepad_RightShoulder, &AAIAtlasCharacter::ArchiveLift);
	Bind(TEXT("FieldEcho"), EKeys::R, EKeys::Gamepad_DPad_Up, &AAIAtlasCharacter::FieldEcho);
	Bind(TEXT("Recall"), EKeys::G, EKeys::Gamepad_DPad_Down, &AAIAtlasCharacter::Recall);
	Bind(TEXT("WellWord"), EKeys::F, EKeys::Gamepad_FaceButton_Top, &AAIAtlasCharacter::SpeakAtWell);
	Bind(TEXT("View"), EKeys::V, EKeys::Gamepad_RightThumbstick, &AAIAtlasCharacter::ToggleView);
	Bind(TEXT("Focus"), EKeys::RightMouseButton, EKeys::Gamepad_LeftTrigger, &AAIAtlasCharacter::FocusOn, &AAIAtlasCharacter::ReleaseFocus);
	Bind(TEXT("Spark"), EKeys::LeftMouseButton, EKeys::Gamepad_RightTrigger, &AAIAtlasCharacter::CastSpark);
	if (auto* Workshop = PC->FindComponentByClass<UBellWorkshop>())
	{
		auto SpellKey = [&](FKey Key, FKey Pad, void (UBellWorkshop::*Press)())
		{
			auto* Action = NewObject<UInputAction>(FestivalControls);
			Action->ValueType = EInputActionValueType::Boolean;
			FestivalControls->MapKey(Action, Key);
			FestivalControls->MapKey(Action, Pad);
			Input->BindAction(Action, ETriggerEvent::Started, Workshop, Press);
		};
		SpellKey(EKeys::Tab, EKeys::Gamepad_Special_Left, &UBellWorkshop::Open);
		SpellKey(EKeys::Q, EKeys::Gamepad_LeftShoulder, &UBellWorkshop::QuickCast);
	}
	Subsystem->AddMappingContext(FestivalControls, 1);
}

void AAIAtlasCharacter::EndPlay(const EEndPlayReason::Type Reason)
{
	if (auto* PC = Cast<APlayerController>(GetController()))
	{
		if (auto* Input = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			if (FestivalControls) Input->RemoveMappingContext(FestivalControls);
		}
	}
	Super::EndPlay(Reason);
}

void AAIAtlasCharacter::SprintOn()
{
	bSprint = true;
	GetCharacterMovement()->MaxWalkSpeed = 750;
}

void AAIAtlasCharacter::SprintOff()
{
	bSprint = false;
	GetCharacterMovement()->MaxWalkSpeed = 500;
}

void AAIAtlasCharacter::Notify(const FString& Text)
{
	Message = Text;
	MessageTime = 2.6f;
}

bool AAIAtlasCharacter::AtWell() const
{
	return Well.IsValid() && FVector::Dist(GetActorLocation(), Well->GetActorLocation()) < 345;
}

void AAIAtlasCharacter::SpeakAtWell()
{
	if (VaultFight && VaultFight->Active()) VaultFight->Resonate();
	else if (Waterway && Waterway->Active()) FieldEcho();
	else if (StreetScene && !Busy()) StreetScene->Listen();
}

void AAIAtlasCharacter::ArchiveLift()
{
	if (Busy()) return;
	if (Waterway && Waterway->Active()) Waterway->Arc();
	else if (Hall) Hall->Lift();
}

void AAIAtlasCharacter::FieldEcho()
{
	if (!Busy() && Waterway && Waterway->Active()) Waterway->Echo();
}

void AAIAtlasCharacter::Recall()
{
	if (!Busy() && Waterway && Waterway->Active()) Hall->Lift();
}

void AAIAtlasCharacter::Interact()
{
	if (Busy()) return;
	if (Hall && Hall->Interact()) return;
	if (StreetScene && StreetScene->Interact()) return;
	if (Controller)
	{
		auto* Workshop = Controller->FindComponentByClass<UBellWorkshop>();
		if (Workshop && Workshop->AtRack()) { Workshop->Open(); return; }
	}
	if (NearLadder() && GetCharacterMovement()->IsMovingOnGround())
	{
		if (!LadderReady()) Notify(TEXT("The bell releases this ladder."));
		else
		{
			FHitResult Roof;
			const FVector Above = LadderBase + FVector(0, 145, 560);
			if (GetWorld()->LineTraceSingleByChannel(Roof, Above, Above - FVector(0, 0, 180), ECC_Pawn,
				FCollisionQueryParams(SCENE_QUERY_STAT(Ladder), false, this)) && Roof.GetActor()->ActorHasTag(TEXT("Roof")))
			{
				const double Half = GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
				ClimbTo(Roof.ImpactPoint + FVector(0, 0, Half + 3), 1.38f);
			}
		}
	}
	else if (AtWell()) Notify(TEXT("A star in the stone. The banner bears its twin."));
}

void AAIAtlasCharacter::Dodge()
{
	if (Busy() || DodgeDelay > 0 || !GetCharacterMovement()->IsMovingOnGround()) return;
	FVector Dir = GetPendingMovementInputVector().GetSafeNormal2D();
	if (Dir.IsZero()) Dir = GetLastMovementInputVector().GetSafeNormal2D();
	if (Dir.IsZero()) return;
	Start = GetActorLocation();
	End = Start + Dir * 300;
	Elapsed = 0;
	Duration = 0.24f;
	DodgeDelay = 0.8f;
	Motion = EMotion::Dodge;
	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->DisableMovement();
}

bool AAIAtlasCharacter::TryMantle()
{
	FVector Destination;
	return FindLedge(Destination) && ClimbTo(Destination, 0.42f);
}

bool AAIAtlasCharacter::CanMantle() const
{
	FVector Destination;
	return GetCharacterMovement()->IsMovingOnGround() && FindLedge(Destination) && ClearClimb(Destination);
}

bool AAIAtlasCharacter::FindLedge(FVector& Destination) const
{
	if (Busy() || !Controller) return false;
	const FVector Forward = Controller->GetControlRotation().Vector().GetSafeNormal2D();
	const double Half = GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
	const FVector Foot = GetActorLocation() - FVector::UpVector * Half;
	const FVector Probe = Foot + FVector::UpVector * 48;
	const FCollisionQueryParams Params(SCENE_QUERY_STAT(Mantle), false, this);
	FHitResult Face, Top;
	if (!GetWorld()->LineTraceSingleByChannel(Face, Probe, Probe + Forward*120, ECC_Pawn, Params)
		|| FVector::DotProduct(Face.ImpactNormal, Forward) > -0.65) return false;
	const FVector Above = Face.ImpactPoint - Face.ImpactNormal * 68 + FVector::UpVector * 94;
	if (!GetWorld()->LineTraceSingleByChannel(Top, Above, Above - FVector::UpVector * 93, ECC_Pawn, Params)
		|| !GetCharacterMovement()->IsWalkable(Top)) return false;
	const double Rise = Top.ImpactPoint.Z - Foot.Z;
	if (Rise < 50 || Rise > 130) return false;
	Destination = Top.ImpactPoint + FVector::UpVector * (Half + 3);
	return true;
}

bool AAIAtlasCharacter::ClearClimb(const FVector& Destination) const
{
	const FVector From = GetActorLocation();
	const FVector Lift(From.X, From.Y, Destination.Z);
	const auto Shape = GetCapsuleComponent()->GetCollisionShape(-0.5f);
	const FCollisionQueryParams Params(SCENE_QUERY_STAT(ClimbClearance), false, this);
	auto Blocked = [&](FVector A, FVector B)
	{
		return GetWorld()->SweepTestByChannel(A, B, FQuat::Identity, ECC_Pawn, Shape, Params);
	};
	return !Blocked(From, Lift) && !Blocked(Lift, Destination);
}

bool AAIAtlasCharacter::ClimbTo(const FVector& Destination, float Seconds)
{
	if (!ClearClimb(Destination)) return false;
	Start = GetActorLocation();
	End = Destination;
	Elapsed = JumpBuffer = 0;
	Duration = Seconds;
	Motion = EMotion::Climb;
	StopJumping();
	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->DisableMovement();
	return true;
}

void AAIAtlasCharacter::MoveAlongPath(float DeltaSeconds)
{
	Elapsed += DeltaSeconds;
	const double T = FMath::Min(1.f, Elapsed / Duration);
	const double Split = Duration > 1 ? 0.80 : 0.55;
	const FVector Lift(Start.X, Start.Y, End.Z);
	FHitResult Hit;
	auto Sweep = [&](FVector To) { SetActorLocation(To, true, &Hit); };
	if (Motion == EMotion::Dodge)
	{
		Sweep(FMath::Lerp(Start, End, T));
	}
	else if (T <= Split)
	{
		Sweep(FMath::Lerp(Start, Lift, T / Split));
	}
	else
	{
		// Keep the corner even if a long frame spans both segments.
		if (GetActorLocation().Z < Lift.Z - 0.01) Sweep(Lift);
		if (!Hit.bBlockingHit) Sweep(FMath::Lerp(Lift, End, (T - Split) / (1 - Split)));
	}
	if (T >= 1 || Hit.bBlockingHit)
	{
		Motion = EMotion::Free;
		GetCharacterMovement()->SetMovementMode(MOVE_Falling);
	}
}

void AAIAtlasCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	UpdateFestival(DeltaSeconds);
	Tailor();
	if (Hall) Hall->Advance(DeltaSeconds);
	if (StreetScene) StreetScene->Advance(DeltaSeconds);
	MessageTime = FMath::Max(0.f, MessageTime - DeltaSeconds);
	DodgeDelay = FMath::Max(0.f, DodgeDelay - DeltaSeconds);
	if (bInTransit) { JumpBuffer = 0; return; }
	if (Busy()) MoveAlongPath(DeltaSeconds);
	else if (JumpBuffer > 0 && !TryMantle()) JumpBuffer -= DeltaSeconds;
}
