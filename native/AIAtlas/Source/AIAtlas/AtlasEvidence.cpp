#include "AtlasRoute.h"

#if !UE_BUILD_SHIPPING
#include "AIAtlas.h"
#include "DynamicRHI.h"
#include "Engine/GameViewportClient.h"
#include "ImageUtils.h"
#include "RenderTimer.h"
#include "UnrealClient.h"

void UAtlasRoute::PrepareEvidence()
{
	bProfile = FParse::Param(FCommandLine::Get(), TEXT("AtlasProfile"));
	FParse::Value(FCommandLine::Get(), TEXT("AtlasCapture="), FrameLimit);
	FrameLimit = bProfile ? 0 : FMath::Clamp(FrameLimit, 0, 3600);
	if (!bProfile && !FrameLimit) return;
	Output = FPaths::ProjectSavedDir() / TEXT("Route") / FDateTime::UtcNow().ToString(TEXT("%Y%m%d-%H%M%S"));
	IFileManager::Get().MakeDirectory(*Output, true);
	UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_OUTPUT %s"), *Output);
	if (bProfile)
	{
		Samples.Reserve(1024 * 1024);
		Samples = TEXT("lap,frame,step,wall_ms,game_ms,gpu_ms\n");
	}
	else
	{
		UGameViewportClient::OnScreenshotCaptured().AddUObject(this, &UAtlasRoute::SaveFrame);
	}
}

void UAtlasRoute::Sample()
{
	if (bProfile)
	{
		const double Now = FPlatformTime::Seconds();
		if (Previous > 0)
		{
			const int32 Step = FMath::Clamp(Index, 0, Steps.Num() - 1);
			Samples.Appendf(TEXT("%d,%llu,\"%s\",%.4f,%.4f,%.4f\n"), Lap, static_cast<unsigned long long>(GFrameCounter),
				*Steps[Step].Label, (Now - Previous)*1000,
				FPlatformTime::ToMilliseconds(GGameThreadTime), FPlatformTime::ToMilliseconds(RHIGetGPUFrameCycles()));
		}
		Previous = Now;
	}
	else if ((Lap > 0 || Age > 2.f) && Frames < FrameLimit && !FScreenshotRequest::IsScreenshotRequested())
	{
		FScreenshotRequest::RequestScreenshot(false, true);
	}
}

void UAtlasRoute::SaveFrame(int32 Width, int32 Height, const TArray<FColor>& Pixels)
{
	const FString File = Output / FString::Printf(TEXT("%05d.jpg"), Frames);
	if (!FImageUtils::SaveImageByExtension(*File, FImageView(Pixels.GetData(), Width, Height), 92))
	{
		UE_LOG(LogAIAtlas, Error, TEXT("ATLAS_FAIL writing frame %s"), *File);
		bFailed = true;
		FPlatformMisc::RequestExitWithStatus(false, 1);
		return;
	}
	++Frames;
	if (Frames == 1 || Frames % 240 == 0)
		UE_LOG(LogAIAtlas, Display, TEXT("ATLAS_CAPTURE %d %dx%d"), Frames, Width, Height);
	if (Frames >= FrameLimit) UGameViewportClient::OnScreenshotCaptured().RemoveAll(this);
}
#endif
