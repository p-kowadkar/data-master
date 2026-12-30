#include "AIAtlasCharacter.h"
#include "AtlasFolio.h"
#include "EmberStreet.h"
#include "TurningArchive.h"
#include "Aqueduct.h"
#include "AIAtlas.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "GameFramework/PlayerController.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/SpringArmComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Sound/SoundWave.h"
#include "UObject/ConstructorHelpers.h"

void AAIAtlasCharacter::BuildArms()
{
	static ConstructorHelpers::FObjectFinder<USoundWave> Sound(TEXT("/Game/Atlas/Audio/S_FestivalBell"));
	Chime = Sound.Object;
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Tube(TEXT("/Engine/BasicShapes/Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Ball(TEXT("/Engine/BasicShapes/Sphere"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Bronze(TEXT("/Game/Atlas/Blockout/M_brass"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Gold(TEXT("/Game/Atlas/Blockout/M_gold"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Leather(TEXT("/Game/Atlas/Blockout/M_umber"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Cyan(TEXT("/Game/Atlas/Blockout/M_foam"));
	auto Add = [&](FName Label, UStaticMesh* Shape, UMaterialInterface* Surface,
		FVector Offset, FVector Size, FRotator Angle)
	{
		auto* Piece = CreateDefaultSubobject<UStaticMeshComponent>(Label);
		Piece->SetupAttachment(FollowCamera);
		Piece->SetStaticMesh(Shape);
		Piece->SetMaterial(0, Surface);
		Piece->SetRelativeLocationAndRotation(Offset, Angle);
		Piece->SetRelativeScale3D(Size / 100);
		Piece->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Piece->SetCastShadow(false);
		Piece->SetOnlyOwnerSee(true);
		Piece->SetVisibility(false);
		Arms.Add(Piece);
	};
	for (int32 Side : {-1, 1})
	{
		const FRotator Angle(-67, -Side * 18, 0);
		Add(Side > 0 ? TEXT("RightBracer") : TEXT("LeftBracer"), Tube.Object, Bronze.Object,
			FVector(31, Side*21, -18), FVector(10, 10, 24), Angle);
		Add(Side > 0 ? TEXT("RightBand") : TEXT("LeftBand"), Tube.Object, Gold.Object,
			FVector(38, Side*18.7, -15), FVector(10.7, 10.7, 2.1), Angle);
		Add(Side > 0 ? TEXT("RightThumb") : TEXT("LeftThumb"), Ball.Object, Leather.Object,
			FVector(43, Side*13.5, -12), FVector(7, 4, 5), Angle);
		Add(Side > 0 ? TEXT("RightGlove") : TEXT("LeftGlove"), Ball.Object, Leather.Object,
			FVector(42, Side*17, -13), FVector(12, 9, 10), Angle);
	}
	Add(TEXT("Rod"), Tube.Object, Bronze.Object, FVector(48, 15, -10), FVector(3, 3, 31), FRotator(-61, -17, 0));
	Add(TEXT("SparkTip"), Ball.Object, Cyan.Object, FVector(61, 11, -3), FVector(5), FRotator::ZeroRotator);
}

void AAIAtlasCharacter::BeginFestival()
{
	CameraBoom->TargetOffset = FVector(0, 0, 80);
	CameraBoom->SocketOffset = FVector(0, 55, 18);
	CameraBoom->TargetArmLength = 350;
	CameraBoom->bEnableCameraLag = false;
	CameraBoom->bEnableCameraRotationLag = false;
	TArray<AActor*> Pieces;
	UGameplayStatics::GetAllActorsWithTag(this, TEXT("Ladder"), Pieces);
	for (AActor* Piece : Pieces)
	{
		Ladder.Add(Piece);
		LadderBase += Piece->GetActorLocation();
	}
	if (!Pieces.IsEmpty()) LadderBase /= Pieces.Num();
	LadderBase.Z = 0;
}

void AAIAtlasCharacter::CalcCamera(float DeltaTime, FMinimalViewInfo& OutResult)
{
	Super::CalcCamera(DeltaTime, OutResult);
	if (Hall && Hall->Inside())
	{
		OutResult.PostProcessSettings.bOverride_AutoExposureBias = true;
		OutResult.PostProcessSettings.AutoExposureBias = Waterway->Active() ? -.55f : -1.25f;
		OutResult.PostProcessBlendWeight = 1;
	}
	if (bFirstPerson || !Controller) return;
	// Converge the offset third-person camera on the shared trace, including under spring arm compression.
	const FHitResult Aim = Target();
	const FVector ToTarget = (Aim.bBlockingHit ? Aim.ImpactPoint : Aim.TraceEnd) - OutResult.Location;
	if (FVector::DotProduct(ToTarget, GetControlRotation().Vector()) > 1)
		OutResult.Rotation = ToTarget.Rotation();
}

FVector AAIAtlasCharacter::SparkOrigin() const
{
	return bFirstPerson ? Arms.Last()->GetComponentLocation() : GetMesh()->GetSocketLocation(TEXT("hand_r"));
}

void AAIAtlasCharacter::ToggleView()
{
	// This is an instantaneous cut. Do not reuse motion vectors from the previous viewpoint.
	if (auto* PC = Cast<APlayerController>(Controller))
	{
		if (PC->PlayerCameraManager) PC->PlayerCameraManager->SetGameCameraCutThisFrame();
	}
	bFirstPerson = !bFirstPerson;
	CameraBoom->SocketOffset = bFirstPerson ? FVector::ZeroVector : FVector(0, 55, 18);
	CameraBoom->TargetArmLength = bFirstPerson ? 0 : 350;
	GetMesh()->SetOwnerNoSee(bFirstPerson);
	if (Clothes.Num()) Clothes.FindChecked("Suit")->SetVisibility(!bFirstPerson,true);
	for (UStaticMeshComponent* Piece : Arms) Piece->SetVisibility(bFirstPerson);
}

void AAIAtlasCharacter::FocusOn()
{
	const auto* F=UAtlasFolio::Find(this);
	bFocus=F && F->ToggleAim ? !bFocus : true;
}
void AAIAtlasCharacter::ReleaseFocus()
{
	const auto* F=UAtlasFolio::Find(this);
	if (!F || !F->ToggleAim) FocusOff();
}
void AAIAtlasCharacter::FocusOff() { bFocus = false; }

FVector AAIAtlasCharacter::AimOrigin() const
{
	return GetActorLocation() + CameraBoom->TargetOffset;
}

FHitResult AAIAtlasCharacter::Target() const
{
	// Both cameras sit on the same line through the eye, even when the arm retracts.
	FHitResult Hit;
	const FVector Origin = AimOrigin();
	GetWorld()->LineTraceSingleByChannel(Hit, Origin, Origin + GetControlRotation().Vector()*6500,
		ECC_Visibility, FCollisionQueryParams(SCENE_QUERY_STAT(Focus), false, this));
	return Hit;
}

FHitResult AAIAtlasCharacter::RodTrace(const FHitResult& Aim) const
{
	const FVector Eye = AimOrigin();
	const FVector Tip = Eye + GetControlRotation().RotateVector(FVector(61, 11, -3));
	const FVector Goal = Aim.bBlockingHit ? Aim.ImpactPoint : Aim.TraceEnd;
	const FCollisionQueryParams Params(SCENE_QUERY_STAT(Rod), false, this);
	FHitResult Hit;
	// The tip can already extend beyond thin cover. Sweep from the hand before firing.
	if (GetWorld()->SweepSingleByChannel(Hit, Eye, Tip, FQuat::Identity, ECC_Visibility,
		FCollisionShape::MakeSphere(2), Params)) return Hit;
	if (Aim.bBlockingHit && FVector::DotProduct(Goal-Tip, Tip-Eye) <= 0) return Aim;
	GetWorld()->LineTraceSingleByChannel(Hit, Tip, Goal + (Goal-Tip).GetSafeNormal() * 2, ECC_Visibility, Params);
	return Hit.bBlockingHit ? Hit : Aim;
}

bool AAIAtlasCharacter::BellHit(const FHitResult& Hit) const
{
	return Hit.GetActor() && Hit.GetActor()->ActorHasTag(TEXT("Bell"));
}

void AAIAtlasCharacter::CastSpark()
{
	if (Busy() || SparkDelay > 0) return;
	++Casts;
	SparkDelay = .42f;
	const FHitResult Hit = RodTrace(Target());
	Impact = Hit.bBlockingHit ? Hit.ImpactPoint : Hit.TraceEnd;
	if (Waterway && Waterway->Spark(Hit)) return;
	if (Hall && Hall->Strike(Hit)) return;
	if (StreetScene) StreetScene->Spark(Hit, BellHit(Hit));
	if (!BellHit(Hit)) return;
	if (Chime) UGameplayStatics::PlaySoundAtLocation(this, Chime, Impact, 0.8f*UAtlasFolio::Effects(this), 1.f);
	if (!Drops && !Ladder.IsEmpty())
	{
		++Drops;
		Notify(TEXT("The bell rings. The market ladder drops."));
		UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_LADDER_DROP parts=%d"), Ladder.Num());
	}
	else Notify(TEXT("The bell rings across the square."));
}

void AAIAtlasCharacter::RestoreLadder()
{
	if (Drops || Ladder.IsEmpty()) return;
	Drops = 1;
	DropProgress = 1;
	for (auto& Piece : Ladder)
		if (Piece.IsValid()) Piece->AddActorWorldOffset(FVector(0, 0, -450));
}

bool AAIAtlasCharacter::NearLadder() const
{
	const FVector Pos = GetActorLocation();
	return !Ladder.IsEmpty() && Pos.Z < 170 && Pos.Y < LadderBase.Y && FVector::Dist2D(Pos, LadderBase) < 200;
}

void AAIAtlasCharacter::UpdateFestival(float Dt)
{
	SparkDelay = FMath::Max(0.f, SparkDelay - Dt);
	const auto* F=UAtlasFolio::Find(this);
	const float Base=F ? float(F->Fov) : 90.f;
	const float Desired=bFocus ? Base-20 : (Hall && Hall->Inside() && !bFirstPerson ? Base+10 : Base);
	FollowCamera->SetFieldOfView(F && F->Reduced ? Desired : FMath::FInterpTo(FollowCamera->FieldOfView,Desired,Dt,14.f));
	if (!Drops || LadderReady()) return;
	const float Next = FMath::Min(1.f, DropProgress + Dt / 0.65f);
	const float Fall = (Next*Next - DropProgress*DropProgress) * 450.f;
	for (auto& Piece : Ladder)
	{
		if (Piece.IsValid()) Piece->AddActorWorldOffset(FVector(0, 0, -Fall));
	}
	DropProgress = Next;
}
