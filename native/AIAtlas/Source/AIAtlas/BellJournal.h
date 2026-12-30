#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "BellJournal.generated.h"

USTRUCT()
struct FArchiveSave
{
	GENERATED_BODY()
	UPROPERTY() int32 Content = 1;
	UPROPERTY() int32 Here = 0;
	UPROPERTY() int32 From = 0;
	UPROPERTY() int32 Pending = -1;
	UPROPERTY() int32 Clears = 0;
	UPROPERTY() int32 Variant = 0;
	UPROPERTY() int32 Practice = 0;
	UPROPERTY() int32 Remedy = 0;
	UPROPERTY() int32 MissCount = 0;
	UPROPERTY() int32 MissLimit = 0;
	UPROPERTY() int32 MissIndex = 0;
	UPROPERTY() int32 Emitted = 0;
	UPROPERTY() bool MissJump = false;
	UPROPERTY() int32 Width = 0;
	UPROPERTY() int32 Reading = 4;
	UPROPERTY() bool Reduced = false;
	UPROPERTY() FString Bells = TEXT("for i in range(3):\n    cast(\"chime\")");
	UPROPERTY() FString Strip = TEXT("if heat > 5:\n    print(\"jump\")\nelse:\n    print(\"walk\")");
	UPROPERTY() FString Steps = TEXT("for i in range(4):\n    if i > limit:\n        print(\"jump\")\n    else:\n        print(\"walk\")");
	UPROPERTY() bool Wheel = false;
	UPROPERTY() int32 Released = 0;
	UPROPERTY() bool ReachedVault = false;
	UPROPERTY() int32 Beat = 0;
	UPROPERTY() int32 Anchors = 0;
	UPROPERTY() int32 Pair = 4;
	UPROPERTY() int32 BadPair = -1;
	UPROPERTY() int32 Forecasts = 0;
	UPROPERTY() bool Restored = false;
	UPROPERTY() bool Rematch = false;
	UPROPERTY() bool Repaired = false;
	bool Courier() const { return Released==2; }
	bool Valid() const;
};

UCLASS()
class UBellPage : public USaveGame
{
	GENERATED_BODY()
public:
	UPROPERTY() int32 Schema = 5;
	UPROPERTY() FArchiveSave Archive;
	UPROPERTY() int32 Sequence = 0;
	UPROPERTY() FString Draft;
	UPROPERTY() FString Preset;
	UPROPERTY() int32 Revision = 0;
	UPROPERTY() int32 Count = 3;
	UPROPERTY() int32 StreetFlags = 0;
	UPROPERTY() bool SawStamp = false;
};

UCLASS()
class UBellJournal : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	void Load();
	void Select(int Profile);
	int ActiveProfile = 0;
	bool SkipTitle = false;
	bool LastWriteFailed = false;
	bool Write();
	UPROPERTY() TObjectPtr<UBellPage> Page;
	bool ReadOnly = false;
	bool Recovered = false;
private:
	bool SavePage();
	FString Slot(int32 N) const;
};
