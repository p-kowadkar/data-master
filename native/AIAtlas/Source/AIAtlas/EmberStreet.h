#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "EmberStreet.generated.h"

class AAIAtlasCharacter;
class UBellJournal;
class UBoxComponent;
class USoundWave;
class SEditableTextBox;
struct FStreetKit;

UCLASS()
class UEmberStreet : public UActorComponent
{
	GENERATED_BODY()
public:
	void Start(AAIAtlasCharacter* Player, USoundWave* Bell);
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	void Advance(float Dt);
	void Homecoming();
	bool Interact();
	void Spark(const FHitResult& Hit, bool BellHit);
	bool Targetable(const FHitResult& Hit) const;
	FString Cue() const;
	FString Caption() const;
	void Listen();
	void Close();
	void Speak(FString Word);
	FString Inscription() const;
	int32 Flags() const;
	bool Listening() const { return Sheet.IsValid(); }

private:
	UPROPERTY() TObjectPtr<AAIAtlasCharacter> Hero;
	UPROPERTY() TObjectPtr<UBellJournal> Journal;
	UPROPERTY() TObjectPtr<AActor> Stage;
	UPROPERTY() TObjectPtr<USoundWave> Chime;
	UPROPERTY() TObjectPtr<class UAudioComponent> StreetBell;
	UPROPERTY() TObjectPtr<UBoxComponent> Fuse;
	UPROPERTY() TObjectPtr<UBoxComponent> Wick;
	UPROPERTY() TMap<FName, TObjectPtr<USceneComponent>> Groups;
	TSharedPtr<SWidget> Sheet;

	void BuildStreet();
	void Market(FStreetKit& Kit);
	void Animate(float Dt);
	void Refresh();
	void Say(FString Line, float Duration = 4.f);
	void Save();
	void Light();
	void Vanish(const TCHAR* Entrance);
	void Show(FName Name, bool Visible);
	USceneComponent* Group(FName Name) const;
	bool Near(FName Name, double Range) const;
	bool AtCart() const;
	FString Speech;
	float SpeechLeft = 0, Demo = 0, Time = 0, Flare = 0, Silence = 0;
	float NextClink = .35f;
	bool bLampHidden = false, InRange = false, Hinted = false, CantSave = false;
#if !UE_BUILD_SHIPPING
	friend class UAtlasRoute;
	int32 BellsHeard = 0;
	void TypeWord(const FString& Word);
#endif
};
