#include "BellJournal.h"
#include "BellScript.h"
#include "StreetStory.h"
#include "Kismet/GameplayStatics.h"

FString UBellJournal::Slot(int32 N) const
{
	return FString::Printf(TEXT("AtlasBells%d"), N % 2);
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
		auto* Saved = Cast<UBellPage>(UGameplayStatics::LoadGameFromSlot(Slot(N), 0));
		if (Saved && Saved->Schema == 1) { Saved->StreetFlags = 0; Saved->Schema = 2; }
		if (Saved && Saved->Schema != 2) { ReadOnly = true; continue; }
		if (!Saved || !Street::Valid(Saved->StreetFlags) || Saved->Sequence <= 0 || Saved->Sequence % 2 != N ||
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
	if (!Page || ReadOnly || !Street::Valid(Page->StreetFlags) || Page->Sequence == MAX_int32) return false;
	const int32 Next = Page->Sequence + 1;
	Page->Sequence = Next;
	const FString Name = Slot(Next);
	if (UGameplayStatics::SaveGameToSlot(Page, Name, 0))
	{
		const auto* Check = Cast<UBellPage>(UGameplayStatics::LoadGameFromSlot(Name, 0));
		if (Check && Check->Schema == 2 && Check->StreetFlags == Page->StreetFlags &&
			 Check->Sequence == Next && Check->Preset == Page->Preset &&
			Check->Draft == Page->Draft && Check->Revision == Page->Revision && Check->Count == Page->Count)
			return true;
	}
	--Page->Sequence;
	return false;
}
