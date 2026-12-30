#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "AtlasRoute.generated.h"

class AAIAtlasCharacter;

// Opt-in Development replay. Each step waits for the physical pawn or an observed result.
UCLASS()
class UAtlasRoute : public UActorComponent
{
	GENERATED_BODY()
public:
	UAtlasRoute();
#if !UE_BUILD_SHIPPING
	virtual void TickComponent(float Dt, ELevelTick Type, FActorComponentTickFunction* TickFn) override;

private:
	struct FStep
	{
		FString Label;
		TFunction<bool()> Advance;
	};
	TArray<FStep> Steps;
	int32 Index = 0, Lap = 0, Count = 10;
	float Age = 0, Delta = 0;
	bool bFirst = false, bFailed = false;
	AAIAtlasCharacter* Hero = nullptr;
	APlayerController* PC = nullptr;
	void Require(bool Passed, const TCHAR* Label);
	void Queue(const FString& Label, TFunction<bool()> Step);
	void Wait(float Seconds);
	void Key(FKey K, bool Press);
	void Tap(FKey K);
	void Walk(double X, double Y, double Floor, bool Sprint = false, bool ContinueSprint = false);
	void Face(double Yaw, double Pitch = -10);
	bool bProfile = false;
	int32 Frames = 0, FrameLimit = 0;
	double Previous = 0;
	FString Output, Samples;
	void PrepareEvidence();
	void Sample();
	void SaveFrame(int32 Width, int32 Height, const TArray<FColor>& Pixels);
	FVector SavedTarget;
	int32 BeforeCast = 0;
	void Challenges();
	void Shooting();
	void Circuit();
	void StreetRun(int32 Mode);
	void ArchiveRun(int32 Mode);
	void WaterRun(int32 Mode);
	void VaultRun(int32 Mode);
	void PlayerRun(int32 Mode);
#endif
};
