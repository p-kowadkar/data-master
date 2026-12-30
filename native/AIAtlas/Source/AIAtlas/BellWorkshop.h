#pragma once

#include "CoreMinimal.h"
#include "BellScript.h"
#include "Containers/Ticker.h"
#include "Components/ActorComponent.h"
#include "BellWorkshop.generated.h"

class UBellJournal;
class USoundWave;
class UStaticMesh;
class UMaterialInterface;
class UStaticMeshComponent;
class SLoopBook;
struct FBellRun;

UCLASS()
class UBellWorkshop : public UActorComponent
{
	GENERATED_BODY()
public:
	UBellWorkshop();
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;

	void Open();
	void Close();
	void QuickCast();
	bool Spend(int Amount);
	bool BeginEcho(int Count,class UAqueduct* Field);
	void CancelFieldEcho();
	bool FieldPractice() const;
	bool SwarmPractice() const;
	float EchoDelay() const;
	bool AtRack() const;
	FString Cue() const;
	bool Editing() const { return Book.IsValid(); }
	int32 BellCount() const;
	bool RemembersArin() const;
	const FString& Draft() const;
	void Edit(FString Source);
	void Choose(int32 Count);
	void Run(bool Step = false);
	void Cancel();
	void Equip();
	bool EquipFromArchive(const FString& Source);
	bool Running() const;
	bool CanEquip() const;
	int32 Lit() const { return Preview; }
	const FString& Status() const { return Info; }
	const FString& Printed() const { return Output; }
	bool Failed() const { return bProblem; }
	int32 Revision() const;
	int32 Energy() const { return FMath::FloorToInt(Mana); }

private:
	UPROPERTY() TObjectPtr<UBellJournal> Journal;
	UPROPERTY() TObjectPtr<USoundWave> Chime;
	UPROPERTY() TObjectPtr<UStaticMesh> Cylinder;
	UPROPERTY() TObjectPtr<UStaticMesh> Globe;
	UPROPERTY() TObjectPtr<UStaticMesh> Beam;
	UPROPERTY() TObjectPtr<UMaterialInterface> Brass;
	UPROPERTY() TObjectPtr<UMaterialInterface> Glow;
	UPROPERTY() TObjectPtr<UMaterialInterface> Timber;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Bells;
	UPROPERTY() TObjectPtr<AActor> Rack;
	TSharedPtr<SWidget> Book;
	TSharedRef<SWidget> MakeBook();
	TSharedPtr<FBellRun, ESPMode::ThreadSafe> Pending;
	FTSTicker::FDelegateHandle Ticker;
	APlayerController* OwnerPC() const;
	bool Advance(float Dt);
	void Submit(bool Restore);
	void Receive();
	void Forget();
	void Pulse(bool Practice, int32 Index);
	void BuildRack();
	void UpdateRack();
	void Store();
	void Inform(const FString& Message, bool Problem = false);
	void FinishPractice();

	using FVariants = std::array<BellScript::Result, BellScript::MaxTargets>;
	FVariants Checked{}, Equipped{};
	uint64 Request = 0;
	bool bProblem = false, bApproved = false, bPrepared = false;
	bool bStep = false, bPreviewing = false, bHasTrace = false;
	int32 Preview = 0, EchoIndex = 0, EchoTotal = 0;
	friend class UAtlasRoute;
	TWeakObjectPtr<class UAqueduct> EchoField;
	int FieldCount = 0;
	double RegenAt = 0;
	float Mana = 100;
	double LastWorldTime = 0;
	double Deadline = 0, Next = 0, NextEcho = 0, ReadyAt = 0, CueUntil = 0, FlashUntil = 0;
	FString Info, Output;
#if !UE_BUILD_SHIPPING
	void Verify();
	int32 TestStage = 0, Heard = 0, OriginalMixMode = 0;
	double PausedAt = 0;
	void TypeFixture(const FString& Text);
	double TestTime = 0, MixTime = 0;
	bool bVerify = false, bStall = false, bStop = false;
	void Snapshot(const FString& Name);
#endif
};
