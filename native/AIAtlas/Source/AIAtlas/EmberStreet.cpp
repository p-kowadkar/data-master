#include "EmberStreet.h"
#include "AtlasFolio.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "BellJournal.h"
#include "StreetStory.h"
#include "Components/BoxComponent.h"
#include "Components/AudioComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/GameViewportClient.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundWave.h"

int32 UEmberStreet::Flags() const { return Journal->Page->StreetFlags; }
USceneComponent* UEmberStreet::Group(FName Name) const { return Groups.FindChecked(Name).Get(); }
void UEmberStreet::Show(FName Name, bool Visible)
{
	auto* Part = Group(Name);
	if (Part->IsVisible() != Visible) Part->SetVisibility(Visible, true);
}

void UEmberStreet::Start(AAIAtlasCharacter* Player, USoundWave* Bell)
{
	Hero = Player;
	Chime = Bell;
	Journal = GetWorld()->GetGameInstance()->GetSubsystem<UBellJournal>();
	Journal->Load();
	BuildStreet();
	Refresh();
	if (Flags() & Street::Roof) Hero->RestoreLadder();
	if (Journal->Page->Archive.Restored) Homecoming();
	else if (Flags() & Street::Missing)
		Say(TEXT("Nia    I still have the boot. Your book still says Arin."));
	else Say(TEXT("Arin    Last one up the kitchen steps buys tea, Nia!"), 2.1f);
}

void UEmberStreet::EndPlay(const EEndPlayReason::Type Reason)
{
	if (Sheet && GetWorld()->GetGameViewport()) GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Sheet.ToSharedRef());
	Sheet.Reset();
	if (IsValid(StreetBell)) StreetBell->Stop();
	if (Stage) Stage->Destroy();
	Super::EndPlay(Reason);
}

void UEmberStreet::Homecoming()
{
	Refresh();
	Silence=Demo=0;
	NextClink=Time+.65f;
	Say(TEXT("Nia    The bell is back. I can hear the band again. Where's Arin's flute?"),6);
	UE_LOG(LogAIAtlas,Display,TEXT("M6_INN courier=%d flags=%d repaired=%d"),
		Journal->Page->Archive.Courier(),Flags(),Journal->Page->Archive.Repaired);
}

void UEmberStreet::Refresh()
{
	using namespace Street;
	const int32 S = Flags();
	Show("Arin", !(S & Missing));
	Show("Boot", S & Missing);
	Show("Tracks", S & Missing);
	Show("Imp", (S & Missing) && !(S & Voice));
	Show("Rune", (S & Missing) && !(S & Voice));
	Show("Gate", !(S & Drain));
	Show("Wet", S & Drain);
	Show("Seal", S & Routes);
	Show("Flame", S & Lamp);
	const auto& A=Journal->Page->Archive;
	Show("Patch", (S & Mended) || A.Repaired);
	Show("Soot", (S & Scorched) && !A.Repaired);
	Show("Return",A.Restored);
	Show("Ringer",A.Restored);
	Show("Postman",A.Restored && A.Courier());
	Show("Toll",A.Restored);
	if (A.Restored) Group("Boot")->SetRelativeRotation(FRotator(157,0,0));
	Show("Rockets", !(S & Street::Market));
	Show("Loose", !(S & Street::Market));
	// Disable the trace target when its fuse is gone.
	Fuse->SetCollisionEnabled(S & Street::Market ? ECollisionEnabled::NoCollision : ECollisionEnabled::QueryOnly);
	Group("Rune")->SetRelativeRotation(FRotator(0,0,S & Alert ? 0 : 45));
	if ((S & Following) && !Group("Wisp")->IsVisible())
		Group("Wisp")->SetWorldLocation(Hero->GetActorLocation() + FVector(0,-60,65));
	Show("Wisp", S & Following);
}

void UEmberStreet::Save()
{
	CantSave = !Journal->Write();
	Refresh();
	if (CantSave) UE_LOG(LogAIAtlas, Warning, TEXT("Street progress remains in this session only"));
}

void UEmberStreet::Say(FString Line, float Duration)
{
	Speech = MoveTemp(Line);
	SpeechLeft = Duration;
}

FString UEmberStreet::Caption() const
{
	if (SpeechLeft > 0) return Speech;
	if (CantSave) return TEXT("Save unavailable. Changes last for this visit only.");
	return {};
}

bool UEmberStreet::Near(FName Name, double Range) const
{
	return FVector::Dist(Hero->GetActorLocation(), Group(Name)->GetComponentLocation()) < Range;
}

bool UEmberStreet::AtCart() const
{
	const auto P = Hero->GetActorLocation();
	return P.Y < 855 && P.Z < 220 && FMath::Abs(P.X+1020) < 275 && P.Y > 530;
}

void UEmberStreet::Light()
{
	Journal->Page->StreetFlags |= Street::Lamp;
	Demo = 0;
	Save();
	Say(TEXT("Sage    One spark for the wick. Mind the rockets behind me."));
}

void UEmberStreet::Vanish(const TCHAR* Entrance)
{
	if (Street::Apply(Journal->Page->StreetFlags, Street::Missing) != Street::Result::Disappeared) return;
	Demo = 0;
	Silence = 7;
	if (IsValid(StreetBell)) StreetBell->Stop();
	Save();
	if (Chime) UGameplayStatics::PlaySound2D(this, Chime, .74f*UAtlasFolio::Effects(this), .65f);
	Say(TEXT("[ One bell. The street falls silent. ]    Nia    Arin?"), 3);
#if !UE_BUILD_SHIPPING
	++BellsHeard;
	UE_LOG(LogAIAtlas, Display, TEXT("M3_VANISH entrance=%s"), Entrance);
#endif
}

void UEmberStreet::Advance(float Dt)
{
	using namespace Street;
	Time += Dt;
	SpeechLeft -= Dt;
	Flare = FMath::Max(0.f, Flare-Dt);
	const auto P = Hero->GetActorLocation();
	const bool Beside = Near("Sage", 385);
	if (Journal->Page->Archive.Restored && P.X<4000 && Time>=NextClink && Chime)
	{
		StreetBell=UGameplayStatics::SpawnSoundAtLocation(this,Chime,Group("Ringer")->GetComponentLocation(),
			FRotator::ZeroRotator,.095f*UAtlasFolio::Effects(this),1.26f);
		NextClink=Time+3.6f;
	}
	if (!(Flags() & Missing))
	{
		// A stall bell sounds at irregular intervals while the festival is still alive.
		if (Time>=NextClink && Chime)
		{
			StreetBell = UGameplayStatics::SpawnSoundAtLocation(this,Chime,Group("Tea")->GetComponentLocation(),
				FRotator::ZeroRotator,.075f*UAtlasFolio::Effects(this),1.26f);
			NextClink = Time + 3.6f + .7f*FMath::Sin(Time);
		}
		if (P.Z >= 440 && P.X >= 700 && P.Y > 460 && P.Y < 1480) Vanish(TEXT("roof"));
		else if (P.Z < -50 && P.Y < -550) Vanish(TEXT("drain"));
		else if (P.Size2D() < 440 && P.Z < 350) Vanish(TEXT("well"));
		else if (P.X > 1950 && P.Z < 260) Vanish(TEXT("east"));
		else if (!Beside && Demo > 0)
		{
			Demo = 0;
			SpeechLeft = 0;
		}
		else if (Beside && !InRange && !(Flags() & Lamp))
		{
			const bool Recap = Flags() & MetSage;
			Journal->Page->StreetFlags |= MetSage;
			if (!Recap) Save();
			Demo = Recap ? 1.1f : 2.9f;
			Say(Recap ? TEXT("Sage    The word was spark.") : TEXT("Sage    Watch the wick. A single word will do.    print(\"spark\")"));
		}
		else if (Demo > 0 && (Demo -= Dt) <= 0) Light();
		else if (InRange && !Beside && Speech.StartsWith(TEXT("Sage"))) SpeechLeft = 0;
	}
	InRange = Beside;
	if (Silence > 0)
	{
		const float Before = Silence;
		Silence -= Dt;
		if (Before > 4 && Silence <= 4 && SpeechLeft <= 0)
			Say(TEXT("Sage    Two cups of tea. Who did I pour the other one for?"), 3.8f);
	}
	const bool Secret = (Flags() & Following) && Near("Sluice", 410);
	if (Secret && !Hinted) Say(Flags() & Drain ? TEXT("The wisp follows the prints into the side channel.") :
		TEXT("The wisp darts under the grate. More tracks behind it."), 2.8f);
	Hinted = Secret;
	Animate(Dt);
}

FString UEmberStreet::Cue() const
{
	using namespace Street;
	const int32 S = Flags();
	if (Journal->Page->Archive.Restored)
	{
		if (Near("Postman",154) && Journal->Page->Archive.Courier()) return TEXT("X   Courier");
		if (Near("Nia",180)) return TEXT("X   Inspect the boot");
		if (AtCart()) return (S & Scorched) && !Journal->Page->Archive.Repaired ?
			TEXT("X   Repair the burnt awning") : TEXT("X   Inspect the visor");
		if (Near("Ringer",166)) return TEXT("X   Street band");
	}
	if (AtCart()) return S & Street::Market ? TEXT("X   /   West     Tea seller") : TEXT("X   Mend awning       Spark   Light rockets");
	if (Near("Sluice",225)) return S & Drain ? TEXT("X   Inspect wet tracks") : TEXT("X   /   West     Raise sluice");
	if (Hero->AtWell()) return S & Routes ? TEXT("X   Archive seal       F   Speak") : TEXT("X   Inspect       F   /   North    Speak");
	if (Near("Nia",180)) return TEXT("X   /   West     Nia");
	if (Near("Sage",220)) return TEXT("X   /   West     Sage");
	if (Near("Chain",240)) return TEXT("X   Chain glint       Spark   Bell decoy");
	return {};
}

bool UEmberStreet::Interact()
{
	using namespace Street;
	int32& S = Journal->Page->StreetFlags;
	auto& A=Journal->Page->Archive;
	if (A.Restored && Near("Postman",154) && A.Courier()) Say(TEXT("Courier    I owe you a crossing. Look for me at the Bellwood toll."));
	else if (A.Restored && Near("Nia",180))
	{
		Say(TEXT("Nia    A Bellwood toll stamp on his sole! We take the road at dawn."),7);
		if (!Journal->Page->SawStamp) { Journal->Page->SawStamp=true; Save(); }
	}
	else if (A.Restored && Near("Ringer",166)) Say(TEXT("Ringer    Hear that rest? The flute used to come in there."));
	else if (A.Restored && AtCart() && (S & Scorched) && !A.Repaired)
	{
		A.Repaired=true;
		Save();
		Say(TEXT("Tea seller    That's the hole patched. And look at the mark inside that visor."));
	}
	else if (A.Restored && AtCart() && (S & Street::Market))
		Say(TEXT("Inside Traptrix's visor, under the brass lining, is Sage's star."),6);
	else if (AtCart())
	{
		if (Apply(S,Mended)==Result::Fixed) { Save(); Say(TEXT("Tea seller    You stitched my sun back together. Tea's on me.")); }
		else Say(S & Mended ? TEXT("Tea seller    Our patch held! I kept your cup warm.") :
			TEXT("Tea seller    Those rockets left a hole. You still owe me a new awning."));
	}
	else if (Near("Sluice",225))
	{
		if (Apply(S, Drain)==Result::Clue) Save();
		Say(TEXT("Water spills into a second channel. Two sets of prints slip behind the guard."));
	}
	else if (Hero->AtWell())
	{
		Hero->DescribeWell();
		if (Apply(S,Visited)==Result::Entered) Save();
		Say(S & Routes ? TEXT("The brass star opens. The way to the Turning Archive is clear.") :
			TEXT("A moon blinks. The imp watches the tower, its back to the drain."));
	}
	else if (Near("Nia",180)) Say(S & Missing ? TEXT("Nia    Sage says I came alone. Then whose boot am I holding?") :
		TEXT("Nia    He always takes the steps two at a time."));
	else if (Near("Sage",220))
	{
		if (!(S & Lamp)) Light();
		else Say(S & Missing ? TEXT("Sage    Your book says Arin. I remember only the tea.") :
			TEXT("Sage    The lantern is lit. Fancy helping the tea seller?"));
	}
	else if (Near("Chain",240)) Say(TEXT("A broken link bears the general's seal. Ring the tower to lure the guard."));
	else return false;
	return true;
}

bool UEmberStreet::Targetable(const FHitResult& Hit) const
{
	return Hit.GetComponent() == Fuse || Hit.GetComponent() == Wick;
}

void UEmberStreet::Spark(const FHitResult& Hit, bool BellHit)
{
	using namespace Street;
	int32& S = Journal->Page->StreetFlags;
	if (Hit.GetComponent()==Fuse && Apply(S,Scorched)==Result::Burned)
	{
		Flare = 1.6f;
		Save();
		Say(TEXT("Tea seller    Duck! ... That was my last good awning."));
	}
	else if (Hit.GetComponent()==Wick && !(S & Lamp)) Light();
	else if (BellHit && Apply(S, Roof)==Result::Clue)
	{
		Save();
		Say(TEXT("The imp follows the ringing. A broken chain flashes below the banner."));
	}
}

FString UEmberStreet::Inscription() const
{
	if (Flags() & Street::Voice) return TEXT("The imp has fled. A moon still blinks in the water.");
	return Flags() & Street::Alert ? TEXT("The imp turns. A square rune reads   ember") :
		TEXT("A diamond rune reads   demon destructo");
}

void UEmberStreet::Speak(FString Word)
{
	using namespace Street;
	if (!Sheet || !Hero->AtWell()) return;
	Close();
	const auto Text = StringCast<UTF8CHAR>(*Word,Word.Len());
	const Result R = Street::Speak(Journal->Page->StreetFlags,
		std::string_view(reinterpret_cast<const char*>(Text.Get()), Text.Length()));
	if (R!=Result::Unchanged) Save();
	switch (R)
	{
	case Result::Called: Say(TEXT("A wisp rises from the well. Say the same word here to let it rest.")); break;
	case Result::Dismissed: Say(TEXT("The wisp folds its wings. The moon remembers you.")); break;
	case Result::Wrong: Say(TEXT("The rune changed. Match every letter and space.")); break;
	case Result::Clue: Say(TEXT("The imp scatters. Arin's star matches the seal on the well.")); break;
	default: Say(TEXT("Only the moon answers now.")); break;
	}
}
