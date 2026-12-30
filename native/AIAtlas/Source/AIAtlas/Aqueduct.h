#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "AqueductRules.h"
#include "Aqueduct.generated.h"

class AAIAtlasCharacter;
class UBellWorkshop;
class UBellJournal;
class UBoxComponent;
class USoundWave;
struct FArchiveSave;
struct FStreetKit;

struct FChannelImp
{
	Flood::Imp Body;
	FVector At{}, Home{}, Noise{}, Away{}, Target{};
	float Yaw=180;
};

UCLASS()
class UAqueduct : public UActorComponent
{
	GENERATED_BODY()
public:
	void Start(AAIAtlasCharacter* Player,USoundWave* Bell);
	void Prepare();
	void Arrived(int Room);
	bool Active() const;
	void Advance(float Dt);
	bool Spark(const FHitResult& Hit);
	bool Targetable(const FHitResult& Hit) const;
	void Rain();
	void Arc();
	void Echo();
	void Pulse(int Index);
	void Use();
	FString Cue() const;
	FString Caption() const;
	int Cages() const;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;

private:
	friend class UAtlasRoute;
	friend class UTrapVault;
	friend class AFestivalHUD;
	UPROPERTY() TObjectPtr<AAIAtlasCharacter> Hero;
	UPROPERTY() TObjectPtr<UBellJournal> Journal;
	UPROPERTY() TObjectPtr<USoundWave> Chime;
	UPROPERTY() TObjectPtr<AActor> Stage;
	UPROPERTY() TMap<FName,TObjectPtr<USceneComponent>> Groups;
	UPROPERTY() TArray<TObjectPtr<UBoxComponent>> Targets;
	UPROPERTY() TArray<TObjectPtr<UBoxComponent>> Locks;
	FArchiveSave& State() const;
	UBellWorkshop* Book() const;
	FVector Origin() const;
	FVector Player() const;
	FVector AimAt(int Id) const;
	FVector CageAt(int Id) const;
	int HitId(const FHitResult& Hit) const;
	bool Visible(FVector From,FVector To) const;
	void Tell(FString Line,float Time=3);
	void Bell(FVector At,float Pitch);
	void Save();
	void ResetEncounter();
	void Chase(int Id,float Dt);
	void Strike(int Id,Flood::Spell Action);
	void Alert(FVector At,int Direct);
	void Power();
	void Build();
	void Ruins(FStreetKit& K);
	void Actors(FStreetKit& K);
	void Animate(float Dt);
	void Beam(int Index,FVector A,FVector B,float Time);
	USceneComponent* Node(FName Name) const;
	FChannelImp Enemies[Flood::Imps];
	Flood::Water Water;
	Flood::Latches Row;
	Flood::Path Chain;
	FVector Traces[3][2]{};
	float Flash[3]{};
	float Clock=0, RainCD=0, ArcCD=0, Hurt=0, Left=0;
	int Health=100, Retries=0, Attacks=0, Blocked=0;
	bool Unsaved=false, Aborted=false, CageCast=false;
	TArray<int> Locked;
	FString Message;
};
