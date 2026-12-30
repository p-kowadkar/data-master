#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "AtlasFolio.generated.h"

UCLASS()
class UAtlasFolio : public UActorComponent
{
	GENERATED_BODY()
public:
	UAtlasFolio();
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void TickComponent(float Dt, ELevelTick Type, FActorComponentTickFunction* Tick) override;
	static UAtlasFolio* Find(const UObject* Context);
	static float Effects(const UObject* Context);
	enum Page { Cover, Rest, Notes, Options, Keyboard, Controller, Slots, Finale, Leave };
	UPROPERTY() TObjectPtr<class UBellJournal> Journal;
	UPROPERTY() TObjectPtr<class UTexture2D> CoverArt;
	bool Visible() const { return Panel.IsValid(); }
	bool Handle(FKey Key,EInputEvent Event);
	FKey Translate(FKey Key) const;
	FString Legend(FString Text) const;
	FString Objective() const;
	FString Detail() const;
	FString Row(int I) const;
	int Rows() const;
	void Choose(int I,int Direction=1);
	void Open(Page To);
	void Resume();
	void Settings(bool Read);
	void Soundtrack();
	int Menu=Cover, Cursor=0, First=0;
	bool Title=true, Capture=false, Pad=false;
	bool ToggleAim=false, Reduced=false, Low=false, Invert=false, Guide=true, Large=false;
	int Fov=90, Mouse=100, Stick=100, Music=50, FX=90;
	FString Notice;
private:
	UPROPERTY() TObjectPtr<class USoundWave> Festival;
	UPROPERTY() TObjectPtr<class USoundWave> Return;
	UPROPERTY() TObjectPtr<class UAudioComponent> Band;
	TSharedPtr<SWidget> Panel;
	TArray<FKey> Original, Assigned;
	TArray<FString> Actions;
	APlayerController* PC() const;
	void Bind(FKey Key);
	void Apply();
	bool Ending=false;
	int Tune=-1;
	float StampTime=0;
};
