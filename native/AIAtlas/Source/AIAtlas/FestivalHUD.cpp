#include "FestivalHUD.h"
#include "AtlasFolio.h"
#include "AIAtlasCharacter.h"
#include "EmberStreet.h"
#include "TurningArchive.h"
#include "Aqueduct.h"
#include "TrapVault.h"
#include "BellJournal.h"
#include "BellWorkshop.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"

void AFestivalHUD::DrawHUD()
{
	Super::DrawHUD();
	auto* Hero = Cast<AAIAtlasCharacter>(GetOwningPawn());
	if (!Canvas || !Hero) return;
	auto* F=UAtlasFolio::Find(this);
	if (F && F->Visible()) return;
	auto* Workshop = GetOwningPlayerController()->FindComponentByClass<UBellWorkshop>();
	auto* Street = Hero->StreetScene.Get();
	auto* Hall = Hero->Hall.Get();
	auto* Field = Hero->Waterway.Get();
	const bool InField = Field && Field->Active();
	if ((Hall && Hall->Editing()) || (Workshop && Workshop->Editing()) || (Street && Street->Listening())) return;
	const float Scale = Canvas->SizeY / 900.f;
	const float CX = Canvas->SizeX * 0.5f;
	const FLinearColor Gold(1, 0.64f, 0.19f);
	const FLinearColor Dark(0.009f, 0.022f, 0.038f, 0.88f);
	const float CY = Canvas->SizeY * .5f;
	if (F && F->Journal && F->Guide && !InField)
	{
		FString Goal=F->Objective();
		if (F->Journal->LastWriteFailed || F->Journal->ReadOnly) Goal=TEXT("Saving unavailable");
		float W,H;
		const float Size=FMath::Max(1.f,Scale*1.17f);
		auto* Font=GEngine->GetLargeFont();
		GetTextSize(Goal,W,H,Font,Size);
		const float X=Canvas->SizeX-W-52*Scale;
		DrawRect(Dark,X-18*Scale,24*Scale,W+36*Scale,H+49*Scale);
		DrawRect(Gold,X-18*Scale,24*Scale,3*Scale,H+49*Scale);
		DrawText(Goal,FLinearColor::White,X,34*Scale,Font,Size);
		DrawText(F->Legend(TEXT("Esc   /   Journal")),Gold,X,42*Scale+H,Font,FMath::Max(1.f,Scale));
	}
	const auto Aim = Hero->Target();
	const bool bReady = (Hero->BellHit(Aim) && Hero->BellHit(Hero->RodTrace(Aim))) ||
		(Street && Street->Targetable(Hero->RodTrace(Aim))) || (Hall && Hall->IsClapper(Hero->RodTrace(Aim))) || (InField && Field->Targetable(Hero->RodTrace(Aim)));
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
		if (!InField && Hint.IsEmpty()) Hint = Workshop->Cue();
		if (InField) DrawWaterway(Field,Workshop,Scale);
		else if (Workshop->Revision() > 0)
		{
			DrawRect(Dark, 26*Scale, 25*Scale, 212*Scale, 43*Scale);
			DrawText(F ? F->Legend(FString::Printf(TEXT("Q   ECHO      %d / 100"),Workshop->Energy())) : FString(), Gold, 40*Scale, 33*Scale,
				GEngine->GetLargeFont(), Scale);
		}
	}
	if (Street)
	{
		FString Caption = Hall && (Hall->Inside() || !Hall->Caption().IsEmpty()) ? Hall->Caption() : Street->Caption();
		if (F && F->Journal && !Caption.Contains(TEXT("print("))) Caption=F->Legend(Caption);
		if (!Caption.IsEmpty())
		{
			auto* Font = GEngine->GetLargeFont();
			float W, H;
			GetTextSize(Caption, W, H, Font, 1);
			const float Size = FMath::Min(Scale*(F && F->Large ? 1.67f : 1.32f), Canvas->SizeX*.89f / FMath::Max(W,1.f));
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
	if (F) Hint=F->Legend(Hint);
	if (!Hint.IsEmpty())
	{
		float W, H;
		auto* Font = GEngine->GetLargeFont();
		GetTextSize(Hint,W,H,Font,1);
		const float FontScale = FMath::Min(Canvas->SizeX*.92f/FMath::Max(1.f,W), FMath::Max(1.f, Scale*1.24f));
		GetTextSize(Hint, W, H, Font, FontScale);
		const float Y = Canvas->SizeY * 0.84f;
		DrawRect(Dark, CX-W/2-21*Scale, Y-10*Scale, W+42*Scale, H+20*Scale);
		DrawRect(Gold, CX-W/2-21*Scale, Y-10*Scale, 4*Scale, H+20*Scale);
		DrawText(Hint, FLinearColor::White, CX-W/2, Y, Font, FontScale);
	}
}

void AFestivalHUD::DrawWaterway(UAqueduct* Field,UBellWorkshop* Book,float S)
{
	const FLinearColor Ink(.008,.019,.038,.91), Brass(1,.63,.18), Blue(.11,.85,1), Red(1,.22,.15), Chalk(1,.96,.78);
	auto* F=UAtlasFolio::Find(this);
	const float Mid=Canvas->SizeX*.5f;
	const float Y=Canvas->SizeY-61*S;
	auto Bar=[&](float X,float Top,float Width,float H,float Value,FLinearColor Tint)
	{
		DrawRect(Ink,X-2*S,Top-2*S,Width+4*S,H+4*S);
		DrawRect(Tint,X,Top,Width*Value,H);
	};
	Bar(44*S,34*S,238*S,14*S,Field->Health*.01f,Red);
	Bar(44*S,54*S,238*S,10*S,Book->Energy()*.01f,Blue);
	for (int I=0; I<4; ++I)
	{
		auto T=I*HALF_PI;
		DrawLine(32*S,49*S,(32+FMath::Cos(T)*17)*S,(49+FMath::Sin(T)*17)*S,Brass,5*S);
	}
	if (Field->Hurt>0) DrawRect(FLinearColor(1,.08,.015,Field->Hurt*.18),0,0,Canvas->SizeX,Canvas->SizeY);
	for (int I=0; I<Flood::Imps; ++I)
	{
		const auto& E=Field->Enemies[I];
		const auto P=Field->AimAt(I);
		FVector2D Tip;
		if (!E.Body.Health || FVector::Dist2D(P,Field->Player())>1830 ||
			!Field->Visible(Field->Player()+FVector(0,0,80),P) ||
			!GetOwningPlayerController()->ProjectWorldLocationToScreen(Field->Origin()+P+FVector(0,0,120),Tip,true)) continue;
		Bar(Tip.X-35*S,Tip.Y,70*S,5*S,E.Body.Health/(I==3 ? 5.f : 3.f),Red);
		if (E.Body.Guard) Bar(Tip.X-35*S,Tip.Y+9*S,70*S,3*S,1,Brass);
		if (E.Body.Windup>0) DrawText(TEXT("DODGE"),Chalk,Tip.X-30*S,Tip.Y-24*S,GEngine->GetLargeFont(),S);
	}
	const float Cool[]={Field->RainCD,Field->ArcCD,Book->EchoDelay()};
	const TCHAR* Names[]={TEXT("Q   RAIN"),TEXT("E   ARC"),TEXT("R   ECHO")};
	for (int I=0; I<3; ++I)
	{
		float X=Mid+(I-1)*148*S;
		DrawRect(Ink,X-70*S,Y,140*S,43*S);
		DrawRect(Cool[I]>0 ? Brass : Blue,X-70*S,Y,140*S,3*S);
		const FString Label=FString(Names[I])+(Cool[I]>0 ? FString::Printf(TEXT("  %.1f"),Cool[I]) :
			I==2 && !Book->Revision() ? TEXT("  --") : TEXT(""));
		const FString KeyLabel=F ? F->Legend(Label) : Label;
		float W,H;
		GetTextSize(KeyLabel,W,H,GEngine->GetLargeFont(),1);
		const float Factor=FMath::Min(S,130*S/FMath::Max(1.f,W));
		DrawText(KeyLabel,Chalk,X-W*Factor/2,Y+11*S,GEngine->GetLargeFont(),Factor);
	}
	auto* Fight=Field->Hero->VaultFight.Get();
	if (Fight->Active())
	{
		const auto& P=Fight->Page();
		const bool First=P.Beat==Vault::Swing;
		const bool Attack=First || P.Beat==Vault::LastSwing;
		const auto* Phase=First ? TEXT("THE SWING") : P.Beat==Vault::Chains ? TEXT("TWIN CHAINS") :
			P.Beat==Vault::Bench ? TEXT("WARD") : P.Beat==Vault::Crossing ? TEXT("THE FAULT") :
			P.Beat==Vault::LastSwing ? TEXT("LAST SWEEP") : TEXT("BELL RESTORED");
		auto Label=[&](FString Text,float X,float Top,FLinearColor Color,float Size)
		{
			float W,H;
			auto* Font=GEngine->GetLargeFont();
			GetTextSize(Text,W,H,Font,Size*S);
			DrawText(Text,Color,X-W*.5f,Top*S,Font,Size*S);
		};
		const int Left=First ? 5-Fight->Blows : P.Beat==Vault::Chains ? (P.Anchors ? 2 : 3) : P.Restored && P.Beat==Vault::Victory ? 0 : 1;
		DrawRect(Ink,Mid-231*S,17*S,462*S,64*S);
		Label(FString(TEXT("TRAPTRIX    /    "))+Phase,Mid,24,Chalk,1.2f);
		for (int I=0; I<5; ++I) Bar(Mid+(-220+88*I)*S,56*S,84*S,10*S,I<Left ? 1 : 0,Red);
		const auto* Charge=Fight->Meter.Full() ? TEXT("F   READY") : Fight->Meter.Seen ? TEXT("F   1 / 2") : TEXT("F   0 / 2");
		if (First)
		{
			DrawRect(Ink,Canvas->SizeX-188*S,33*S,153*S,47*S);
			Label(F ? F->Legend(Charge) : FString(Charge),Canvas->SizeX-112*S,45,Brass,1.05f);
		}
		if (Attack && Fight->Action!=UTrapVault::Move::Rest)
		{
			const bool Free=Fight->Action==UTrapVault::Move::Open;
			Bar(Mid-135*S,86*S,270*S,6*S,FMath::Clamp(Fight->Timer/Fight->Duration,0.f,1.f),Free ? Blue : Brass);
			if (Fight->Action==UTrapVault::Move::Sweep && !Fight->Contact)
			{
				const auto At=Field->Player();
				const double T=Vault::Fraction(At.X,At.Y,Fight->Pivot());
				const float X=Mid+(T-.5)*270*S;
				for (int D : {-1,1})
				{
					DrawLine(X-8*S,89*S,X,(89+D*10)*S,Chalk,3*S);
					DrawLine(X+8*S,89*S,X,(89+D*10)*S,Chalk,3*S);
				}
				if ((T-.036)*Fight->Duration-Fight->Timer<(Fight->Page().Reduced ? .17f : .25f))
					Label(TEXT("DODGE NOW"),Mid,111,Brass,1.35f);
			}
		}
		return;
	}
	const FVector2D Map(Canvas->SizeX-119*S,74*S);
	auto Dot=[&](FVector P,FLinearColor Tint,float R)
	{
		DrawRect(Tint,Map.X+(P.X/28-R)*S-82*S,Map.Y+(P.Y/28-R)*S,2*R*S,2*R*S);
	};
	DrawRect(Ink,Map.X-102*S,Map.Y-55*S,204*S,87*S);
	DrawRect(FLinearColor(.13,.28,.32),Map.X-83*S,Map.Y-11*S,166*S,23*S);
	DrawLine(Map.X-82*S,Map.Y-33*S,Map.X+82*S,Map.Y-33*S,Brass,4*S);
	for (auto& E: Field->Enemies) if (E.Body.Health) Dot(E.At,Red,3);
	Dot({4600,0,0},FLinearColor(.79,.44,1),5);
	Dot(Field->Player(),Chalk,5);
}
