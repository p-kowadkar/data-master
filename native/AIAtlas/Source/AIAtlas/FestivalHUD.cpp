#include "FestivalHUD.h"
#include "AIAtlasCharacter.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"

void AFestivalHUD::DrawHUD()
{
	Super::DrawHUD();
	auto* Hero = Cast<AAIAtlasCharacter>(GetOwningPawn());
	if (!Canvas || !Hero) return;
	const float Scale = Canvas->SizeY / 900.f;
	const float CX = Canvas->SizeX * 0.5f;
	const FLinearColor Gold(1, 0.64f, 0.19f);
	const FLinearColor Dark(0.009f, 0.022f, 0.038f, 0.88f);
	FString Hint = Hero->Notice();
	if (Hint.IsEmpty() && Hero->AtWell()) Hint = TEXT("X  /  West     Inspect the well");
	if (!Hint.IsEmpty())
	{
		float W, H;
		auto* Font = GEngine->GetLargeFont();
		GetTextSize(Hint, W, H, Font, Scale);
		const float Y = Canvas->SizeY * 0.84f;
		DrawRect(Dark, CX-W/2-21*Scale, Y-10*Scale, W+42*Scale, H+20*Scale);
		DrawRect(Gold, CX-W/2-21*Scale, Y-10*Scale, 4*Scale, H+20*Scale);
		DrawText(Hint, FLinearColor::White, CX-W/2, Y, Font, Scale);
	}
}
