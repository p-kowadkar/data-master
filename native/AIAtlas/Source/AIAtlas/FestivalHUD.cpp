#include "FestivalHUD.h"
#include "AIAtlasCharacter.h"
#include "EmberStreet.h"
#include "TurningArchive.h"
#include "BellWorkshop.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"

void AFestivalHUD::DrawHUD()
{
	Super::DrawHUD();
	auto* Hero = Cast<AAIAtlasCharacter>(GetOwningPawn());
	if (!Canvas || !Hero) return;
	auto* Workshop = GetOwningPlayerController()->FindComponentByClass<UBellWorkshop>();
	auto* Street = Hero->StreetScene.Get();
	auto* Hall = Hero->Hall.Get();
	if ((Hall && Hall->Editing()) || (Workshop && Workshop->Editing()) || (Street && Street->Listening())) return;
	const float Scale = Canvas->SizeY / 900.f;
	const float CX = Canvas->SizeX * 0.5f;
	const FLinearColor Gold(1, 0.64f, 0.19f);
	const FLinearColor Dark(0.009f, 0.022f, 0.038f, 0.88f);
	const float CY = Canvas->SizeY * .5f;
	const auto Aim = Hero->Target();
	const bool bReady = (Hero->BellHit(Aim) && Hero->BellHit(Hero->RodTrace(Aim))) ||
		(Street && Street->Targetable(Hero->RodTrace(Aim))) || (Hall && Hall->IsClapper(Hero->RodTrace(Aim)));
	const FLinearColor Spark(.16f, 1, .91f);
	const float Radius = (Hero->Focusing() ? 7 : 10) * Scale;
	for (int I = 0; I < 4; ++I)
	{
		const float T = (I + .5f) * HALF_PI;
		const float X = FMath::Cos(T), Y = FMath::Sin(T);
		const float Reach = Radius + (bReady ? 11 : 5) * Scale;
		for (int Pass = 0; Pass < 2; ++Pass)
		{
			DrawLine(CX+X*Radius, CY+Y*Radius, CX+X*Reach, CY+Y*Reach,
				Pass ? (bReady ? Gold : FLinearColor::White) : Dark, (Pass ? 2 : 4)*Scale);
		}
	}
	DrawRect(Dark, CX-3*Scale, CY-3*Scale, 6*Scale, 6*Scale);
	DrawRect(bReady ? Gold : Spark, CX-1.5f*Scale, CY-1.5f*Scale, 3*Scale, 3*Scale);
	if (Hero->Flash() > 0)
	{
		FVector2D Tip;
		if (GetOwningPlayerController()->ProjectWorldLocationToScreen(Hero->LastImpact(), Tip, true))
		{
			FLinearColor Glow = Spark;
			Glow.A = Hero->Flash();
			FVector2D Hand;
			if (GetOwningPlayerController()->ProjectWorldLocationToScreen(Hero->SparkOrigin(), Hand, true))
				DrawLine(Hand.X, Hand.Y, Tip.X, Tip.Y, Glow, 4*Scale);
			for (int I = 0; I < 8; ++I)
			{
				const float D = (1-Glow.A)*65*Scale, T = I*PI/4;
				const FVector2D Dir(FMath::Cos(T), FMath::Sin(T));
				const FVector2D A = Tip+Dir*D, B = A+Dir*14*Scale;
				DrawLine(A.X, A.Y, B.X, B.Y, Glow, 3*Scale);
			}
		}
	}
	FString Hint = Hall ? Hall->Cue() : FString();
	if (Hint.IsEmpty()) Hint = Hero->Notice();
	if (Street && Hint.IsEmpty()) Hint = Street->Cue();
	if (Workshop)
	{
		if (Hint.IsEmpty()) Hint = Workshop->Cue();
		if (Workshop->Revision() > 0)
		{
			DrawRect(Dark, 26*Scale, 25*Scale, 212*Scale, 43*Scale);
			DrawText(FString::Printf(TEXT("Q   ECHO      %d / 100"), Workshop->Energy()), Gold, 40*Scale, 33*Scale,
				GEngine->GetLargeFont(), Scale);
		}
	}
	if (Street)
	{
		const FString Caption = Hall && (Hall->Inside() || !Hall->Caption().IsEmpty()) ? Hall->Caption() : Street->Caption();
		if (!Caption.IsEmpty())
		{
			auto* Font = GEngine->GetLargeFont();
			float W, H;
			GetTextSize(Caption, W, H, Font, 1);
			const float Size = FMath::Min(Scale*1.32f, Canvas->SizeX*.89f / FMath::Max(W,1.f));
			const float Y = Canvas->SizeY*.741f;
			DrawRect(Dark,CX-W*Size/2-24*Scale,Y-11*Scale,W*Size+48*Scale,H*Size+22*Scale);
			DrawRect(Gold,CX-25*Scale,Y-12*Scale,50*Scale,3*Scale);
			DrawText(Caption,FLinearColor::White,CX-W*Size/2,Y,Font,Size);
		}
	}
	if (Hint.IsEmpty() && Hero->NearLadder())
		Hint = Hero->LadderReady() ? TEXT("X  /  West     Climb") : TEXT("X  /  West     Inspect the ladder");
	if (Hint.IsEmpty() && bReady) Hint = TEXT("Spark     LMB  /  RT");
	if (Hint.IsEmpty() && Hero->CanMantle())
		Hint = TEXT("Space  /  South     Mantle");
	if (Hint.IsEmpty() && Hero->AtWell()) Hint = TEXT("X  /  West     Inspect the well");
	if (!Hint.IsEmpty())
	{
		float W, H;
		auto* Font = GEngine->GetLargeFont();
		const float FontScale = FMath::Max(1.f, Scale*1.24f);
		GetTextSize(Hint, W, H, Font, FontScale);
		const float Y = Canvas->SizeY * 0.84f;
		DrawRect(Dark, CX-W/2-21*Scale, Y-10*Scale, W+42*Scale, H+20*Scale);
		DrawRect(Gold, CX-W/2-21*Scale, Y-10*Scale, 4*Scale, H+20*Scale);
		DrawText(Hint, FLinearColor::White, CX-W/2, Y, Font, FontScale);
	}
}
