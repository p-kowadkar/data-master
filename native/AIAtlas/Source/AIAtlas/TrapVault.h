#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "VaultRules.h"
#include "TrapVault.generated.h"

class AAIAtlasCharacter;
class UAqueduct;
class UBoxComponent;
struct FArchiveSave;
struct FStreetKit;

UCLASS()
class UTrapVault : public UActorComponent
{
	GENERATED_BODY()
public:
	void Start(AAIAtlasCharacter* Pawn);
	bool Active() const;
	void Enter();
	void Prepare();
	void Arrived(int Room);
	FVector Checkpoint() const;
	void Advance(float Dt);
	void Use();
	void Resonate();
	void Magic();
	bool Spark(const FHitResult& Hit);
	bool Targetable(const FHitResult& Hit) const;
	FString Caption() const;
	FString Cue() const;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;

private:
	friend class UAtlasRoute;
	friend class UTurningArchive;
	friend class AFestivalHUD;
	UPROPERTY() TObjectPtr<AAIAtlasCharacter> Hero;
	UPROPERTY() TObjectPtr<UAqueduct> Field;
	UPROPERTY() TObjectPtr<AActor> Stage;
	UPROPERTY() TMap<FName,TObjectPtr<USceneComponent>> Parts;
	UPROPERTY() TObjectPtr<UBoxComponent> BellBox;
	UPROPERTY() TObjectPtr<UBoxComponent> Barrier;
	UPROPERTY() TArray<TObjectPtr<UBoxComponent>> Anchors;

	FArchiveSave& Page() const;
	USceneComponent* Node(FName Key) const;
	void Build();
	void Chamber(FStreetKit& K);
	void Armour(FStreetKit& K);
	void Slabs(FStreetKit& K);
	void Pose();
	void Layout();
	void ResetBeat();
	void Change(int Next);
	void Retry(const TCHAR* Why);
	void Break(int Side);
	void Forecast(bool Trap);
	void Swing(float Dt);
	void Counter();
	FVector DropStart{};
	void Say(const FString& Line,float Duration=2.8f);
	void Save();
	bool Pinned() const;
	double Pivot() const;
	FVector Anchor(int Side) const;
	FVector BellAt() const;
	Vault::Charge Meter;
	enum class Move { Wind, Sweep, Drop, Open, Rest };
	Move Action=Move::Wind;
	float Time=0, Timer=0, Duration=0, Notice=0, Shock=0;
	int Passed=0, Blows=0, Falls=0, Hits=0, Warnings=0, Awards=0, LastRatchet=-1;
	bool Contact=false, Evaded=false, Warned=false;
	FString LineText;
};
