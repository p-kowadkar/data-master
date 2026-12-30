#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "FestivalHUD.generated.h"

UCLASS()
class AFestivalHUD : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;
private:
	void DrawWaterway(class UAqueduct* Field,class UBellWorkshop* Book,float Scale);
};
