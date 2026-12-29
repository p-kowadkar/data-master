#include "BellWorkshop.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "Components/StaticMeshComponent.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Sound/SoundWave.h"

void UBellWorkshop::BuildRack()
{
	Rack = GetWorld()->SpawnActor<AActor>();
	auto* Root = NewObject<USceneComponent>(Rack);
	Rack->SetRootComponent(Root);
	Root->RegisterComponent();
	Rack->SetActorLocation(FVector(-480, -445, 0));
	auto Part = [this, Root](UStaticMesh* Mesh, UMaterialInterface* Surface, FVector Offset, FVector Dimensions)
	{
		auto* Component = NewObject<UStaticMeshComponent>(Rack);
		Component->SetupAttachment(Root);
		Component->SetStaticMesh(Mesh);
		Component->SetMaterial(0, Surface);
		Component->SetRelativeLocation(Offset);
		Component->SetRelativeScale3D(Dimensions/100);
		Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Component->RegisterComponent();
		return Component;
	};
	for (float X : {-220.f, 220.f})
	{
		Part(Beam, Timber, {X, 0, 105}, {20, 24, 210});
		Part(Beam, Brass, {X, 0, 80}, {25, 28, 18});
		Part(Globe, Glow, {X, 0, 225}, {26, 26, 38});
	}
	Part(Beam, Timber, {0, 0, 202}, {505, 32, 25});
	Part(Beam, Brass, {0, 0, 216}, {515, 38, 6});
	Part(Beam, Timber, {0, 0, 56}, {480, 60, 18});
	for (int N = 0; N < BellScript::MaxTargets; ++N)
	{
		auto* Body = Part(Cylinder, Brass, {0, 0, 133}, {41, 41, 50});
		Bells.Add(Body);
		for (auto* Detail : { Part(Globe, Brass, {0, 0, 157}, {41, 41, 30}),
			Part(Cylinder, Timber, {0, 0, 178}, {5, 5, 30}),
			Part(Cylinder, Brass, {0, 0, 111}, {52, 52, 10}),
			Part(Globe, Brass, {0, 0, 97}, {16, 16, 21}) })
		{
			Detail->AttachToComponent(Body, FAttachmentTransformRules::KeepWorldTransform);
		}
	}
	UpdateRack();
}

void UBellWorkshop::UpdateRack()
{
	for (int32 N = 0; N < Bells.Num(); ++N)
	{
		Bells[N]->SetVisibility(N < BellCount(), true);
		Bells[N]->SetRelativeLocation(FVector((N - (BellCount()-1)*.5)*68, 0, 133));
		Bells[N]->SetMaterial(0, Brass);
	}
}

bool UBellWorkshop::AtRack() const
{
	const APawn* Hero = OwnerPC()->GetPawn();
	return Rack && Hero && FVector::Dist2D(Hero->GetActorLocation(), Rack->GetActorLocation()) < 310;
}

FString UBellWorkshop::Cue() const
{
	if (!Journal || Book) return {};
	const double Now = GetWorld()->GetTimeSeconds();
	if (Now < CueUntil) return Info;
	if (AtRack()) return bPrepared ? TEXT("X   Edit loop      Q   Echo") : TEXT("X   /   West     Loop workshop");
	return {};
}

void UBellWorkshop::Pulse(bool Practice, int32 Index)
{
	const float Pitch = 0.82f + 0.075f * Index;
	if (Practice)
	{
		UGameplayStatics::PlaySound2D(this, Chime, .5f, Pitch, 0, nullptr, nullptr, true);
	}
	else
	{
		Bells[Index]->SetMaterial(0, Glow);
		FlashUntil = GetWorld()->GetTimeSeconds() + .48;
		UGameplayStatics::PlaySoundAtLocation(this, Chime, Bells[Index]->GetComponentLocation(), .68f, Pitch);
	}
#if !UE_BUILD_SHIPPING
	if (bVerify)
	{
		++Heard;
		UE_LOG(LogAIAtlas, Display, TEXT("M2_PULSE %s index=%d pitch=%.3f sample=%s"),
			Practice ? TEXT("practice") : TEXT("echo"), Index, Pitch, *GetNameSafe(Chime));
	}
#endif
}

void UBellWorkshop::QuickCast()
{
	if (!Journal || Book || UGameplayStatics::IsGamePaused(this)) return;
	if (!bPrepared || Revision() < 1) { Inform(TEXT("Equip a working loop in the workshop first.")); return; }
	const double Now = GetWorld()->GetTimeSeconds();
	if (Now < ReadyAt || EchoIndex < EchoTotal) { Inform(TEXT("Echo is recovering.")); return; }
	const auto* Hero = Cast<AAIAtlasCharacter>(OwnerPC()->GetPawn());
	if (!Hero || Hero->Busy() || !Rack) return;
	const FVector Head = Hero->GetActorLocation()+FVector(0,0,64);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(EchoBells), false, Hero);
	for (int N = 0; N < BellCount(); ++N)
	{
		const FVector Target = Bells[N]->GetComponentLocation();
		if (FVector::Dist(Head, Target) > 1500 || GetWorld()->LineTraceTestByChannel(Head, Target, ECC_Visibility, Params))
		{
			Inform(TEXT("Move closer to the bell rack with a clear view."));
			return;
		}
	}
	const auto& Trace = Equipped[BellCount()-1];
	if (!Trace.ValidFor(BellCount())) { Inform(TEXT("Recheck Echo in the workshop.")); return; }
	const int32 Cost = Trace.Pulses * 5;
	if (Mana < Cost) { Inform(TEXT("Wait for mana to recover.")); return; }
	Mana -= Cost;
	EchoTotal = Trace.Pulses;
	EchoIndex = 0;
	NextEcho = Now;
	ReadyAt = Now + 5;
	Inform(FString::Printf(TEXT("Echo   /   %d bells    -%d mana"), EchoTotal, Cost));
}

bool UBellWorkshop::Advance(float)
{
	if (!Journal || !GetWorld()) return false;
	Receive();
	const double Now = FPlatformTime::Seconds();
	if (bPreviewing && Now >= Next)
	{
		const auto& Trace = Checked[BellCount()-1];
		if (Preview < Trace.Pulses)
		{
			Pulse(true, Preview++);
			Inform(FString::Printf(TEXT("Pulse %d of %d"), Preview, Trace.Pulses));
			Next = Now + (bStep && Preview < Trace.Pulses ? 1.e10 : .25);
		}
		else FinishPractice();
	}
	const double WorldTime = GetWorld()->GetTimeSeconds();
	if (!Book && !UGameplayStatics::IsGamePaused(this))
	{
		if (WorldTime > ReadyAt)
			Mana = FMath::Min(100.f, Mana + 5.f * static_cast<float>(FMath::Max(0., WorldTime-LastWorldTime)));
		if (EchoIndex < EchoTotal && WorldTime >= NextEcho)
		{
			Pulse(false, EchoIndex++);
			NextEcho = WorldTime + .25;
		}
		if (FlashUntil > 0 && WorldTime >= FlashUntil) { UpdateRack(); FlashUntil = 0; }
	}
	LastWorldTime = WorldTime;
#if !UE_BUILD_SHIPPING
	if (bVerify) Verify();
#endif
	return true;
}
