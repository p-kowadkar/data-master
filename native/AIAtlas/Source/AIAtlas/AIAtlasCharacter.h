// Copyright Epic Games, Inc. All Rights Reserved.

#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Logging/LogMacros.h"
#include "AIAtlasCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UInputAction;
class USoundWave;
class UStaticMeshComponent;
class UInputMappingContext;
class UEnhancedInputComponent;
struct FInputActionValue;

DECLARE_LOG_CATEGORY_EXTERN(LogTemplateCharacter, Log, All);

/**
 *  A simple player-controllable third person character
 *  Implements a controllable orbiting camera
 */
UCLASS(abstract)
class AAIAtlasCharacter : public ACharacter
{
	GENERATED_BODY()

	/** Camera boom positioning the camera behind the character */
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Components", meta = (AllowPrivateAccess = "true"))
	USpringArmComponent* CameraBoom;

	/** Follow camera */
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Components", meta = (AllowPrivateAccess = "true"))
	UCameraComponent* FollowCamera;

protected:

	/** Jump Input Action */
	UPROPERTY(EditAnywhere, Category="Input")
	UInputAction* JumpAction;

	/** Move Input Action */
	UPROPERTY(EditAnywhere, Category="Input")
	UInputAction* MoveAction;

	/** Look Input Action */
	UPROPERTY(EditAnywhere, Category="Input")
	UInputAction* LookAction;

	/** Mouse Look Input Action */
	UPROPERTY(EditAnywhere, Category="Input")
	UInputAction* MouseLookAction;

public:

	/** Constructor */
	AAIAtlasCharacter();

protected:

	/** Initialize input action bindings */
	virtual void SetupPlayerInputComponent(class UInputComponent* PlayerInputComponent) override;

protected:

	/** Called for movement input */
	void Move(const FInputActionValue& Value);

	/** Called for looking input */
	void Look(const FInputActionValue& Value);
	void MouseLook(const FInputActionValue& Value);

public:

	/** Handles move inputs from either controls or UI interfaces */
	UFUNCTION(BlueprintCallable, Category="Input")
	virtual void DoMove(float Right, float Forward);

	/** Handles look inputs from either controls or UI interfaces */
	UFUNCTION(BlueprintCallable, Category="Input")
	virtual void DoLook(float Yaw, float Pitch);

	/** Handles jump pressed inputs from either controls or UI interfaces */
	UFUNCTION(BlueprintCallable, Category="Input")
	virtual void DoJumpStart();

	/** Handles jump pressed inputs from either controls or UI interfaces */
	UFUNCTION(BlueprintCallable, Category="Input")
	virtual void DoJumpEnd();

public:

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	UInputAction* GetSprintAction() const { return SprintAction; }
	void SprintOn();
	void SprintOff();
	void Dodge();
	void Interact();
	void SpeakAtWell();
	void ArchiveLift();
	void FieldEcho();
	void Recall();
	bool Dodging() const { return Motion==EMotion::Dodge; }
	UPROPERTY(Transient) TObjectPtr<class UTrapVault> VaultFight;
	UPROPERTY(Transient) TObjectPtr<class UAqueduct> Waterway;
	UPROPERTY(Transient) TObjectPtr<class UTurningArchive> Hall;
	bool bInTransit = false;
	void DescribeWell() { Notify(TEXT("A star in the stone. The banner bears its twin.")); }
	void RestoreLadder();
	UPROPERTY(Transient) TObjectPtr<class UEmberStreet> StreetScene;
	bool AtWell() const;
	bool CanMantle() const;
	virtual void CalcCamera(float DeltaTime, FMinimalViewInfo& OutResult) override;
	FVector SparkOrigin() const;
	void ToggleView();
	void FocusOn();
	void ReleaseFocus();
	void FocusOff();
	void CastSpark();
	bool FirstPerson() const { return bFirstPerson; }
	bool Focusing() const { return bFocus; }
	bool LadderReady() const { return DropProgress >= 1; }
	bool NearLadder() const;
	FHitResult Target() const;
	FHitResult RodTrace(const FHitResult& Aim) const;
	bool BellHit(const FHitResult& Hit) const;
	float Flash() const { return FMath::Max(0.f, (SparkDelay - .19f) / .23f); }
	FVector LastImpact() const { return Impact; }
	int32 DropCount() const { return Drops; }
	int32 CastCount() const { return Casts; }
	bool Busy() const { return bInTransit || Motion != EMotion::Free; }
	bool Sprinting() const { return bSprint; }
	FString Notice() const { return MessageTime > 0 ? Message : FString(); }

	/** Returns CameraBoom subobject **/
	FORCEINLINE class USpringArmComponent* GetCameraBoom() const { return CameraBoom; }

	/** Returns FollowCamera subobject **/
	FORCEINLINE class UCameraComponent* GetFollowCamera() const { return FollowCamera; }

private:
	enum class EMotion : uint8 { Free, Dodge, Climb };
	EMotion Motion = EMotion::Free;
	FVector Start, End;
	float Elapsed = 0, Duration = 0, DodgeDelay = 0, JumpBuffer = 0, MessageTime = 0;
	bool bSprint = false;
	FString Message;
	TWeakObjectPtr<AActor> Well;
	TArray<TWeakObjectPtr<AActor>> Ladder;
	FVector LadderBase = FVector::ZeroVector;
	FVector Impact = FVector::ZeroVector;
	bool bFirstPerson = false, bFocus = false;
	float SparkDelay = 0, DropProgress = 0;
	int32 Drops = 0, Casts = 0;

	UPROPERTY()
	TObjectPtr<USoundWave> Chime;

	UPROPERTY()
	TArray<TObjectPtr<UStaticMeshComponent>> Arms;

	void BuildArms();
	void Dress();
	void Tailor();
	UPROPERTY(Transient) TMap<FName,TObjectPtr<USceneComponent>> Clothes;
	void BeginFestival();
	void UpdateFestival(float Dt);
	FVector AimOrigin() const;

	UPROPERTY(Transient)
	TObjectPtr<UInputMappingContext> FestivalControls;

	UPROPERTY(Transient)
	TObjectPtr<UInputAction> SprintAction;

	void BindFestival(UEnhancedInputComponent* Input);
	void Notify(const FString& Text);
	bool TryMantle();
	bool FindLedge(FVector& Destination) const;
	bool ClearClimb(const FVector& Destination) const;
	bool ClimbTo(const FVector& Destination, float Seconds);
	void MoveAlongPath(float DeltaSeconds);

};
