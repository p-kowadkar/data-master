#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Containers/Ticker.h"
#include "ArchiveRules.h"
#include "TurningArchive.generated.h"

namespace AtlasTrial { inline constexpr float Voices[] = {.83f,.67f,1.48f,1.17f,.92f,1.7f,.73f,.58f,.45f}; }

class AAIAtlasCharacter;
class UBellJournal;
class USoundWave;
class UBoxComponent;
struct FArchiveSave;
struct FArchiveJob;

UCLASS()
class UTurningArchive : public UActorComponent
{
	GENERATED_BODY()
public:
	void Start(AAIAtlasCharacter* Player,USoundWave* Bell);
	void Advance(float Dt);
	void Lift();
	bool Strike(const FHitResult& Hit);
	bool IsClapper(const FHitResult& Hit) const;
	bool Interact();
	bool Inside() const;
	bool Editing() const { return Sheet.IsValid(); }
	FString Caption() const;
	FString Cue() const;
	static FVector Center(int Room);
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;

private:
	friend class UAqueduct;
	friend class UTrapVault;
	bool VaultDesk() const;
	friend class SArchiveSlate;
	friend class UAtlasRoute;
	UPROPERTY() TObjectPtr<AAIAtlasCharacter> Hero;
	UPROPERTY() TObjectPtr<UBellJournal> Journal;
	UPROPERTY() TObjectPtr<USoundWave> Chime;
	UPROPERTY() TObjectPtr<AActor> Stage;
	UPROPERTY() TMap<FName,TObjectPtr<USceneComponent>> Groups;
	UPROPERTY() TArray<TObjectPtr<UBoxComponent>> Drawbridges;
	UPROPERTY() TArray<TObjectPtr<UBoxComponent>> Clappers;
	int RowSize = 0, Touched = 0, OnPlate = -1;
	float Span[2]{};
	float Clock = 0, Left = 0, Turn = 0, Playback = 0;
	int Destination = -1, Desk = 0, LastSound = 0;
	bool Moving = false, Rotating = false, Unsaved = false;
	FString Message;
	AtlasTrial::Report ShowTrace{}, LastRun{};
	FArchiveSave& State() const;
	int RoomAtPlayer() const;
	bool AtSeal() const;
	void Build();
	void Animate(float Dt);
	void Sound(float Pitch);
	void Tell(FString Line,float Duration = 4);
	bool Store();
	bool SafeMove(int To);
	void Arrive();
	bool Travel(int To,bool Rotate=false);
	void ReturnFromFall();
	void Unfold(int Index,float Amount);
	USceneComponent* Node(FName Name) const;

	TSharedPtr<SWidget> Sheet;
	TSharedPtr<FArchiveJob,ESPMode::ThreadSafe> Job;
	FTSTicker::FDelegateHandle Ticker;
	uint64 Request = 0;
	double Deadline = 0;
	FString Feedback;
	AtlasTrial::Forecast Model{};
	bool Trained = false, Problem = false;
	FString& Source() const;
	int FirstRow() const;
	void Open(int Room);
	void Close(bool Save=true);
	void Edit(FString Text);
	void Run(bool Commit);
	void Decide(bool Trap);
	void Replay(bool Ghost);
	void CarryEcho();
	void Cancel();
	bool Poll(float Dt);
	void Resolve(const AtlasTrial::Report& Result,bool Commit);
	FString RowText() const;
	FString PreviousText() const;
	FString WardText() const;
#if !UE_BUILD_SHIPPING
	void TypeFixture(const FString& Text);
	bool SimulateMissing = false, SimulateSaveFailure = false;
#endif
};
