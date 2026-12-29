#include "BellWorkshop.h"

#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "AudioDevice.h"
#include "AudioMixerDevice.h"
#include "AudioMixerPlatformNonRealtime.h"
#include "Misc/FileHelper.h"
#include "BellJournal.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/PlayerController.h"
#include "InputKeyEventArgs.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundWave.h"
#include "UnrealClient.h"

void UBellWorkshop::Snapshot(const FString& Name)
{
	if (FParse::Param(FCommandLine::Get(), TEXT("AtlasScreens")))
		FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir() / (Name + TEXT(".png")), true, false);
}

void UBellWorkshop::Verify()
{
	const double Now = FPlatformTime::Seconds();
	const double Age = Now - TestTime;
	const FString Literal = TEXT("for i in range(3):\n    cast(\"chime\")");
	const FString Adaptive = TEXT("for i in range(count):\n    print(i)\n    cast(\"chime\")");
	const FString Typo = TEXT("for i in range(count):\n    cast(\"other\")");
	auto Require = [this](bool Good, const TCHAR* Why)
	{
		if (Good) return true;
		UE_LOG(LogAIAtlas, Error, TEXT("M2_FAIL stage=%d reason=%s info=%s pulses=%d mana=%d"), TestStage, Why, *Info, Heard, Energy());
		bVerify = false;
		FPlatformMisc::RequestExitWithStatus(false, 1);
		return false;
	};
	auto Key = [this](FKey K, bool Press)
	{
		OwnerPC()->InputKey(FInputKeyEventArgs(nullptr, FInputDeviceId::CreateFromInternalId(0), K,
			Press ? IE_Pressed : IE_Released, Press ? 1.f : 0.f, false, FPlatformTime::Cycles64()));
	};
	if (MixTime > 0)
	{
		auto* Device = GetWorld()->GetAudioDeviceRaw();
		if (!Require(Device && Device->IsNonRealtime(), TEXT("offline device lost"))) return;
		auto* Mixer = static_cast<Audio::FMixerDevice*>(Device);
		auto* Offline = static_cast<Audio::FMixerPlatformNonRealtime*>(Mixer->GetAudioMixerPlatform());
		// The offline platform defaults to a fixed duration per frame. Our editor uses real time.
		Offline->RenderAudio(Now - MixTime);
		MixTime = Now;
	}
	if (Age < .12 || !Require(Age < 10, TEXT("stage timeout"))) return;
	switch (TestStage)
	{
	case 0:
		if (Age < .7 || !OwnerPC()->GetPawn() || Running()) return;
		if (!Require(Chime && Chime->GetDuration() > 2 && Bells.Num()==6, TEXT("rack and audio asset"))) return;
		if (FParse::Param(FCommandLine::Get(), TEXT("AtlasRestore")))
		{
			if (!Require(bPrepared && Revision()==1 && Draft()==Typo && BellCount()==4 &&
				Journal->Page->Preset==Adaptive, TEXT("restored data"))) return;
			UE_LOG(LogAIAtlas, Display, TEXT("M2_RESTORE_OK draft preset revision=1 count=4 backup=%d"), Journal->Recovered);
			bVerify = false;
			FPlatformMisc::RequestExit(false);
			return;
		}
		if (!Require(!bPrepared && Revision()==0 && !Journal->ReadOnly, TEXT("fresh test profile required"))) return;
		if (FParse::Param(FCommandLine::Get(), TEXT("AtlasMix")))
		{
			auto* Audio = GetWorld()->GetAudioDeviceRaw();
			if (!Require(Audio && Audio->IsNonRealtime(), TEXT("requires non-realtime audio"))) return;
			auto* Automatic = IConsoleManager::Get().FindConsoleVariable(TEXT("au.nrt.RenderEveryTick"));
			if (!Require(Automatic != nullptr, TEXT("missing offline mixer control"))) return;
			OriginalMixMode = Automatic->GetInt();
			Automatic->Set(0, ECVF_SetByCode);
			MixTime = Now;
			Audio->StartRecording(nullptr, 16);
		}
		Key(EKeys::Tab, true);
		break;
	case 1:
		Key(EKeys::Tab,false);
		if (!Require(Editing() && UGameplayStatics::IsGamePaused(this), TEXT("Tab paused world"))) return;
		PausedAt = GetWorld()->GetTimeSeconds();
		TypeFixture(Literal);
		Run();
		break;
	case 2:
		if (Running()) return;
		if (!Require(Preview==3 && Heard==3 && !CanEquip(), TEXT("fixed three cannot equip"))) return;
		Choose(2);
		Run();
		break;
	case 3:
		if (Running()) return;
		Equip();
		if (!Require(Failed() && Preview==3 && !Revision() && Info.Contains(TEXT("Spark 3")), TEXT("extra spark"))) return;
		Snapshot(TEXT("M2-mismatch"));
		break;
	case 4:
		Choose(4);
		Run();
		break;
	case 5:
		if (Running()) return;
		if (!Require(Failed() && Info.Contains(TEXT("Bell 4")) && Heard==9, TEXT("missing fourth"))) return;
		UE_LOG(LogAIAtlas, Display, TEXT("M2_LITERAL_OK input=3,2,4 pulses=3,3,3 equip=0"));
		TypeFixture(Adaptive);
		Choose(3);
		Run(true);
		break;
	case 6:
		if (Pending || Age < .4) return;
		if (!Require(Preview==1 && Heard==10, TEXT("single step"))) return;
		Run(true);
		break;
	case 7:
		if (!Require(Preview==2 && Heard==11, TEXT("second step"))) return;
		Cancel();
		if (!Require(!CanEquip() && Draft()==Adaptive && Energy()==100, TEXT("cancel playback"))) return;
		Heard = 0;
		Run();
		break;
	case 8:
		if (Running()) return;
		if (!Require(CanEquip() && Heard==3 && Output==TEXT("0\n1\n2\n"), TEXT("adaptive three"))) return;
		Choose(2);
		Run();
		break;
	case 9:
		if (Running()) return;
		if (!Require(CanEquip() && Heard==5 && Preview==2, TEXT("adaptive two"))) return;
		Choose(4);
		Run();
		break;
	case 10:
		if (Running()) return;
		if (!Require(CanEquip() && Heard==9 && Preview==4 && Energy()==100, TEXT("adaptive four"))) return;
		Snapshot(TEXT("M2-loop"));
		Equip();
		Equip();
		if (!Require(Revision()==1 && bPrepared, TEXT("idempotent equip"))) return;
		UE_LOG(LogAIAtlas, Display, TEXT("M2_VARIABLE_OK input=3,2,4 pulses=3,2,4 step cancel equip revision=1"));
		break;
	case 11:
		TypeFixture(Typo);
		Run();
		break;
	case 12:
		if (Running()) return;
		if (!Require(Failed() && Info.Contains(TEXT("Line 2")) && Draft()==Typo && !CanEquip(), TEXT("error line retained"))) return;
		bStall = true;
		Run();
		Cancel();
		if (!Require(!Running() && Draft()==Typo, TEXT("cancel pending"))) return;
		bStall = false;
		TypeFixture(Adaptive);
		Run();
		++Request;
		break;
	case 13:
		if (!Require(Failed() && Info.Contains(TEXT("stale")) && !Running(), TEXT("stale reply"))) return;
		bStop = true;
		Run();
		bStop = false;
		break;
	case 14:
		if (!Require(Failed() && Info.Contains(TEXT("unavailable")), TEXT("stopped worker"))) return;
		bStall = true;
		Run();
		bStall = false;
		break;
	case 15:
		if (Running()) return;
		UE_LOG(LogAIAtlas, Display, TEXT("M2_WATCH age=%.4f world_dt=%.6f unchanged=%d"), Age, GetWorld()->GetTimeSeconds()-PausedAt, Draft()==Adaptive);
		if (!Require(Age >= 4.95 && Failed() && Info.Contains(TEXT("Timed out")) && Draft()==Adaptive &&
			Heard==9 && Energy()==100 && FMath::Abs(PausedAt-GetWorld()->GetTimeSeconds()) < .0001, TEXT("watchdog preserved state"))) return;
		UE_LOG(LogAIAtlas, Display, TEXT("M2_FAILURES_OK invalid cancel stale stopped timeout=%.3f paused mana=100"), Age);
		TypeFixture(Typo);
		Close();
		break;
	case 16:
		if (!Require(!Editing() && !UGameplayStatics::IsGamePaused(this) && GetWorld()->GetTimeSeconds()>PausedAt,
			TEXT("scene resumed"))) return;
		Mana = 0;
		QuickCast();
		if (!Require(EchoTotal==0 && Revision()==1 && Energy()==0, TEXT("insufficient mana"))) return;
		Mana = 100;
		Key(EKeys::Q,true);
		break;
	case 17:
		Key(EKeys::Q,false);
		if (!Require(EchoTotal==4 && Energy()==80, TEXT("Q cost"))) return;
		QuickCast();
		break;
	case 18:
		if (EchoIndex < EchoTotal || Age < .9) return;
		if (!Require(Heard==13 && Energy()==80 && Revision()==1 && Journal->Page->Preset==Adaptive, TEXT("cooldown and four pulses"))) return;
		Snapshot(TEXT("M2-echo"));
		UE_LOG(LogAIAtlas, Display, TEXT("M2_ECHO_OK pulses=4 mana=80 cooldown draft_safe"));
		break;
	case 19:
		if (Age < .35) return;
		if (FParse::Param(FCommandLine::Get(), TEXT("AtlasMix")))
		{
			float Channels = 0, Rate = 0;
			auto* Device = GetWorld()->GetAudioDeviceRaw();
			if (!Require(Device && Device->IsNonRealtime(), TEXT("no offline device"))) return;
			const auto& Audio = Device->StopRecording(nullptr, Channels, Rate);
			const auto Bytes = MakeArrayView(reinterpret_cast<const uint8*>(Audio.GetData()), static_cast<int32>(Audio.Num()*sizeof(float)));
			if (!Require(Audio.Num() > 0 && FFileHelper::SaveArrayToFile(Bytes,
				*(FPaths::ProjectSavedDir() / TEXT("M2-mix.f32"))), TEXT("non-realtime mix output"))) return;
			UE_LOG(LogAIAtlas, Display, TEXT("M2_MIX channels=%.0f rate=%.0f samples=%d"), Channels, Rate, Audio.Num());
		}
		if (MixTime > 0)
		{
			MixTime = 0;
			IConsoleManager::Get().FindConsoleVariable(TEXT("au.nrt.RenderEveryTick"))->Set(OriginalMixMode, ECVF_SetByCode);
		}
		break;
	case 20:
		// Give the restored mixer several ticks to drain pending commands before shutdown.
		if (Age < .35) return;
		UE_LOG(LogAIAtlas, Display, TEXT("M2_SPELL_OK"));
		bVerify = false;
		FPlatformMisc::RequestExit(false);
		return;
	}
	TestTime = Now;
	++TestStage;
}
#endif
