#include "AtlasFolio.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "BellJournal.h"
#include "StreetStory.h"
#include "Components/AudioComponent.h"
#include "Engine/GameViewportClient.h"
#include "Engine/Texture2D.h"
#include "GameFramework/GameUserSettings.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/ConfigCacheIni.h"
#include "Sound/SoundWave.h"
#include "UObject/ConstructorHelpers.h"

UAtlasFolio::UAtlasFolio()
{
	PrimaryComponentTick.bCanEverTick=true;
	static ConstructorHelpers::FObjectFinder<UTexture2D> Art(TEXT("/Game/Atlas/Player/T_Emberfall"));
	static ConstructorHelpers::FObjectFinder<USoundWave> Song(TEXT("/Game/Atlas/Player/S_Festival"));
	static ConstructorHelpers::FObjectFinder<USoundWave> Home(TEXT("/Game/Atlas/Player/S_Return"));
	CoverArt=Art.Object;
	Festival=Song.Object;
	Return=Home.Object;
}

APlayerController* UAtlasFolio::PC() const { return CastChecked<APlayerController>(GetOwner()); }
UAtlasFolio* UAtlasFolio::Find(const UObject* Context)
{
	auto* OwnerPC=UGameplayStatics::GetPlayerController(Context,0);
	return OwnerPC ? OwnerPC->FindComponentByClass<UAtlasFolio>() : nullptr;
}
float UAtlasFolio::Effects(const UObject* Context)
{
	const auto* F=Find(Context);
	return F && F->Journal ? F->FX*.01f : 1.f;
}

void UAtlasFolio::BeginPlay()
{
	Super::BeginPlay();
	if (!PC()->IsLocalController() || !GetWorld()->GetMapName().EndsWith(TEXT("L_Emberfall"))) return;
#if !UE_BUILD_SHIPPING
	if (!FParse::Param(FCommandLine::Get(),TEXT("AtlasPlayer")) &&
		(FParse::Param(FCommandLine::Get(),TEXT("AtlasRoute")) || FParse::Param(FCommandLine::Get(),TEXT("AtlasSpellTest")))) return;
#endif
	Journal=GetWorld()->GetGameInstance()->GetSubsystem<UBellJournal>();
	Journal->Load();
	auto Add=[this](const TCHAR* Text,FKey K,FKey P=FKey())
	{
		Actions.Add(Text);
		Original.Add(K);
		Original.Add(P);
	};
	Add(TEXT("Interact"),EKeys::X,EKeys::Gamepad_FaceButton_Left);
	Add(TEXT("Camera"),EKeys::V,EKeys::Gamepad_RightThumbstick);
	Add(TEXT("Jump / mantle"),EKeys::SpaceBar,EKeys::Gamepad_FaceButton_Bottom);
	Add(TEXT("Sprint"),EKeys::LeftShift,EKeys::Gamepad_LeftThumbstick);
	Add(TEXT("Dodge"),EKeys::LeftControl,EKeys::Gamepad_FaceButton_Right);
	Add(TEXT("Spark"),EKeys::LeftMouseButton,EKeys::Gamepad_RightTrigger);
	Add(TEXT("Focus"),EKeys::RightMouseButton,EKeys::Gamepad_LeftTrigger);
	Add(TEXT("Book"),EKeys::Tab,EKeys::Gamepad_Special_Left);
	Add(TEXT("Rain / town Echo"),EKeys::Q,EKeys::Gamepad_LeftShoulder);
	Add(TEXT("Arc / lift"),EKeys::E,EKeys::Gamepad_RightShoulder);
	Add(TEXT("Echo"),EKeys::R,EKeys::Gamepad_DPad_Up);
	Add(TEXT("Speak / Resonance"),EKeys::F,EKeys::Gamepad_FaceButton_Top);
	Add(TEXT("Recall"),EKeys::G,EKeys::Gamepad_DPad_Down);
	Add(TEXT("Pause"),EKeys::Escape,EKeys::Gamepad_Special_Right);
	Add(TEXT("Forward"),EKeys::W);
	Add(TEXT("Back"),EKeys::S);
	Add(TEXT("Left"),EKeys::A);
	Add(TEXT("Right"),EKeys::D);
	Assigned=Original;
	Reduced=Journal->Page->Archive.Reduced;
	Settings(true);
	Ending=Journal->Page->SawStamp;
	Title=!Journal->SkipTitle;
	Journal->SkipTitle=false;
	if (Title) Open(Cover);
	else PC()->SetInputMode(FInputModeGameOnly().SetConsumeCaptureMouseDown(false));
	Soundtrack();
	UE_LOG(LogAIAtlas,Display,TEXT("M7_READY journey=%d art=%d score=%d reprise=%d"),Journal->ActiveProfile+1,
		CoverArt!=nullptr,Festival!=nullptr,Return!=nullptr);
}

void UAtlasFolio::EndPlay(const EEndPlayReason::Type Reason)
{
	if (Panel && GetWorld()->GetGameViewport()) GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Panel.ToSharedRef());
	Panel.Reset();
	if (IsValid(Band)) Band->Stop();
	Super::EndPlay(Reason);
}

void UAtlasFolio::Soundtrack()
{
	auto* P=Journal->Page.Get();
	const int Next=Title ? 1 : P->Archive.Here || P->Archive.Pending>=0 ? 0 :
		P->Archive.Restored ? 2 : P->StreetFlags & Street::Missing ? 0 : 1;
	if (Tune!=Next)
	{
		if (IsValid(Band)) Band->Stop();
		Tune=Next;
		auto* Song=Next==2 ? Return.Get() : Next==1 ? Festival.Get() : nullptr;
		Band=Song ? UGameplayStatics::SpawnSound2D(this,Song,.001f) : nullptr;
		UE_LOG(LogAIAtlas,Display,TEXT("M7_MUSIC cue=%d playing=%d"),Tune,IsValid(Band));
	}
	if (IsValid(Band) && Band->VolumeMultiplier!=Music*.006f) Band->SetVolumeMultiplier(Music*.006f);
}

void UAtlasFolio::TickComponent(float Dt,ELevelTick Type,FActorComponentTickFunction* Tick)
{
	Super::TickComponent(Dt,Type,Tick);
	if (!Journal || Visible()) return;
	Soundtrack();
	if (Reduced!=Journal->Page->Archive.Reduced)
	{
		Reduced=Journal->Page->Archive.Reduced;
		Settings(false);
	}
	if (!Ending && Journal->Page->SawStamp && !Journal->Page->Archive.Here && (StampTime+=Dt)>6.5f)
	{
		Ending=true;
		Open(Finale);
	}
}

void UAtlasFolio::Apply()
{
	Journal->Page->Archive.Reduced=Reduced;
	if (auto* OptionsUI=UGameUserSettings::GetGameUserSettings())
	{
		OptionsUI->SetOverallScalabilityLevel(Low ? 0 : 1);
		OptionsUI->SetResolutionScaleNormalized(1);
		OptionsUI->ApplyNonResolutionSettings();
	}
}

void UAtlasFolio::Settings(bool Read)
{
	const TCHAR* Section=TEXT("Atlas.Player");
	auto Number=[&](const TCHAR* Name,int& Value,int Min,int Max)
	{
		if (Read)
		{
			int Saved;
			if (GConfig->GetInt(Section,Name,Saved,GGameUserSettingsIni)) Value=FMath::Clamp(Saved,Min,Max);
		}
		else GConfig->SetInt(Section,Name,Value,GGameUserSettingsIni);
	};
	auto Flag=[&](const TCHAR* Name,bool& Value)
	{
		if (Read) GConfig->GetBool(Section,Name,Value,GGameUserSettingsIni);
		else GConfig->SetBool(Section,Name,Value,GGameUserSettingsIni);
	};
	Number(TEXT("FOV"),Fov,75,105);
	Number(TEXT("Mouse"),Mouse,25,200);
	Number(TEXT("Stick"),Stick,25,200);
	Number(TEXT("Music"),Music,0,100);
	Number(TEXT("Effects"),FX,0,100);
	Flag(TEXT("ToggleAim"),ToggleAim);
	Flag(TEXT("InvertY"),Invert);
	Flag(TEXT("Guide"),Guide);
	Flag(TEXT("LargeCaptions"),Large);
	Flag(TEXT("ReducedMotion"),Reduced);
	Flag(TEXT("Low"),Low);
	TSet<FKey> Used;
	bool Valid=true;
	for (int I=0;I<Original.Num();++I)
	{
		if (!Original[I].IsValid()) continue;
		const FString Name=FString(TEXT("Bind_"))+Original[I].ToString();
		if (Read)
		{
			FString Key;
			if (GConfig->GetString(Section,*Name,Key,GGameUserSettingsIni)) Assigned[I]=FKey(FName(*Key));
			Valid &= Assigned[I].IsValid() && Assigned[I].IsGamepadKey()==Original[I].IsGamepadKey() &&
				!Assigned[I].IsAxis1D() && !Assigned[I].IsAxis2D() && !Used.Contains(Assigned[I]);
			Used.Add(Assigned[I]);
		}
		else GConfig->SetString(Section,*Name,*Assigned[I].ToString(),GGameUserSettingsIni);
	}
	if (!Valid) Assigned=Original;
	if (Read) Apply();
	else GConfig->Flush(false,GGameUserSettingsIni);
}

FKey UAtlasFolio::Translate(FKey Key) const
{
	const int I=Assigned.IndexOfByKey(Key);
	if (I>=0) return Original[I];
	return Original.Contains(Key) ? EKeys::Invalid : Key;
}

void UAtlasFolio::Bind(FKey Key)
{
	if (Key==EKeys::Escape || Key==EKeys::Gamepad_Special_Right)
	{
		Capture=false; Notice.Reset(); return;
	}
	if (!Key.IsValid() || Key.IsGamepadKey()!=(Menu==Controller) || Key.IsAxis1D() || Key.IsAxis2D() ||
		Key==EKeys::MouseScrollUp || Key==EKeys::MouseScrollDown || Key==EKeys::LeftCommand || Key==EKeys::RightCommand) return;
	const int I=2*Cursor+int(Menu==Controller);
	const int Other=Assigned.IndexOfByKey(Key);
	if (Other>=0) Assigned.Swap(I,Other);
	else Assigned[I]=Key;
	Capture=false;
	Notice=Other>=0 && Other!=I ? TEXT("Bindings exchanged.") : TEXT("Binding saved.");
	Settings(false);
}

bool UAtlasFolio::Handle(FKey Key,EInputEvent Event)
{
	if (Event!=IE_Pressed) return Visible();
	Pad=Key.IsGamepadKey();
	if (!Visible())
	{
		if (UGameplayStatics::IsGamePaused(this)) return false;
		const FKey K=Translate(Key);
		if (K==EKeys::Escape || K==EKeys::Gamepad_Special_Right || Key==EKeys::Escape || Key==EKeys::Gamepad_Special_Right)
		{
			Open(Rest);
			return true;
		}
		return !K.IsValid();
	}
	if (Capture) { Bind(Key); return true; }
	if (Key==EKeys::Escape || Key==EKeys::Gamepad_FaceButton_Right || Key==EKeys::Gamepad_Special_Right)
	{
		if (Menu==Rest || Menu==Finale) Resume();
		else if (Menu!=Cover) Open(Title ? Cover : Rest);
		return true;
	}
	const int Dir=Key==EKeys::Down || Key==EKeys::Gamepad_DPad_Down ? 1 : Key==EKeys::Up || Key==EKeys::Gamepad_DPad_Up ? -1 : 0;
	if (Dir)
	{
		Cursor=(Cursor+Dir+Rows())%Rows();
		First=FMath::Clamp(First,Cursor-8,Cursor);
	}
	else if (Key==EKeys::Left || Key==EKeys::Gamepad_DPad_Left) Choose(Cursor,-1);
	else if (Key==EKeys::Enter || Key==EKeys::Gamepad_FaceButton_Bottom || Key==EKeys::Right || Key==EKeys::Gamepad_DPad_Right) Choose(Cursor);
	return true;
}
