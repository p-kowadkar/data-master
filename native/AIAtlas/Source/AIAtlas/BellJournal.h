#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "BellJournal.generated.h"

UCLASS()
class UBellPage : public USaveGame
{
	GENERATED_BODY()
public:
	UPROPERTY() int32 Schema = 2;
	UPROPERTY() int32 Sequence = 0;
	UPROPERTY() FString Draft;
	UPROPERTY() FString Preset;
	UPROPERTY() int32 Revision = 0;
	UPROPERTY() int32 Count = 3;
	UPROPERTY() int32 StreetFlags = 0;
};

UCLASS()
class UBellJournal : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	void Load();
	bool Write();
	UPROPERTY() TObjectPtr<UBellPage> Page;
	bool ReadOnly = false;
	bool Recovered = false;
private:
	FString Slot(int32 N) const;
};
