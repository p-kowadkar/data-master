#include "BellJournal.h"
#include "BellScript.h"
#include "StreetStory.h"
#include "VaultRules.h"
#include "Kismet/GameplayStatics.h"

bool FArchiveSave::Valid() const
{
	using namespace AtlasTrial;
	const auto Room = [](int32 N){ return N>=Town && N<=Arena; };
	const bool RequiresClear = Here>=Bank || Pending>=Bank || From>=Bank || Wheel || Released || ReachedVault;
	const bool NeedsVault = Here==Arena || From==Arena || Pending==Arena || Beat || Restored;
	return Vault::Valid(Beat,Anchors,Pair,BadPair,Forecasts,Restored,Rematch) &&
		(!NeedsVault || ReachedVault) && (!Repaired || Restored) &&
		(!RequiresClear || (Clears & Bit(Ring))) && Released>=0 && Released<=2 && (!Released || Wheel) &&
		(Here!=VaultGate || ReachedVault) && Content==1 && Room(Here) && Room(From) && (Pending==-1 || Room(Pending)) &&
		!(Clears & ~15) && Variant>=0 && Variant<6 && Practice>=0 && Practice<6 &&
		Width>=0 && Width<=4 && Reading>=0 && Reading<8 &&
		(Remedy==0 || ((Remedy==Loops || Remedy==Prism) && MissCount>0 && MissCount<=6 &&
			MissLimit>=0 && MissLimit<=6 && MissIndex>=0 && MissIndex<=6 && Emitted>=0 && Emitted<=12)) &&
		Bells.Len()<=BellScript::MaxSource && Strip.Len()<=BellScript::MaxSource && Steps.Len()<=BellScript::MaxSource;
}

FString UBellJournal::Slot(int32 N) const
{
	return ActiveProfile ? FString::Printf(TEXT("AtlasJourney%d_%d"),ActiveProfile+1,N%2)
		: FString::Printf(TEXT("AtlasBells%d"), N % 2);
}

void UBellJournal::Select(int Profile)
{
	if (Profile<0 || Profile>2 || Profile==ActiveProfile) return;
	Page=nullptr;
	ReadOnly=Recovered=LastWriteFailed=false;
	ActiveProfile=Profile;
	Load();
}

void UBellJournal::Load()
{
	if (Page) return;
	Page = NewObject<UBellPage>(this);
	Page->Draft = TEXT("for i in range(3):\n    cast(\"chime\")");
	bool Any = false;
	for (int32 N = 0; N < 2; ++N)
	{
		if (!UGameplayStatics::DoesSaveGameExist(Slot(N), 0)) continue;
		Any = true;
		TArray<uint8> Data;
		if (!UGameplayStatics::LoadDataFromSlot(Data,Slot(N),0) || Data.Num()<32)
		{
			Recovered=true;
			continue;
		}
		auto* Saved = Cast<UBellPage>(UGameplayStatics::LoadGameFromMemory(Data));
		if (Saved && Saved->Schema == 1) { Saved->StreetFlags = 0; Saved->Schema = 2; }
		if (Saved && Saved->Schema == 2) { Saved->Archive = FArchiveSave(); Saved->Schema = 3; }
		if (Saved && Saved->Schema == 3)
		{
			Saved->Archive.Wheel = Saved->Archive.ReachedVault = false;
			Saved->Archive.Released = 0;
			Saved->Schema = 4;
		}
		if (Saved && Saved->Schema==4) Saved->Schema=5;
		if (Saved && (Saved->Schema != 5 || Saved->Archive.Content != 1)) { ReadOnly = true; continue; }
		if (!Saved || !Saved->Archive.Valid() || !Street::Valid(Saved->StreetFlags) || Saved->Sequence <= 0 || Saved->Sequence % 2 != N ||
			Saved->Revision < 0 || Saved->Count < 1 || Saved->Count > BellScript::MaxTargets ||
			Saved->Draft.Len() > BellScript::MaxSource || Saved->Preset.Len() > BellScript::MaxSource)
		{
			Recovered = true;
			continue;
		}
		if (Saved->Sequence > Page->Sequence) Page = Saved;
	}
	if (Any && Page->Sequence == 0) ReadOnly = true;
}

bool UBellJournal::Write()
{
	LastWriteFailed=!SavePage();
	return !LastWriteFailed;
}

bool UBellJournal::SavePage()
{
	if (!Page || ReadOnly || !Page->Archive.Valid() || !Street::Valid(Page->StreetFlags) || Page->Sequence == MAX_int32) return false;
	const int32 Next = Page->Sequence + 1;
	Page->Sequence = Next;
	const FString Name = Slot(Next);
	if (UGameplayStatics::SaveGameToSlot(Page, Name, 0))
	{
		const auto* Check = Cast<UBellPage>(UGameplayStatics::LoadGameFromSlot(Name, 0));
		if (Check && Check->Schema == 5 &&
			FArchiveSave::StaticStruct()->CompareScriptStruct(&Check->Archive,&Page->Archive,0) && Check->StreetFlags == Page->StreetFlags &&
			Check->Sequence == Next && Check->Preset == Page->Preset &&
			Check->Draft == Page->Draft && Check->Revision == Page->Revision && Check->Count == Page->Count && Check->SawStamp == Page->SawStamp)
			return true;
	}
	--Page->Sequence;
	return false;
}
