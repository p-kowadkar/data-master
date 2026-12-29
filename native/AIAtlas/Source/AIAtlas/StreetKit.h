#pragma once

#include "CoreMinimal.h"
#include "Components/BoxComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "Materials/MaterialInterface.h"

// Group by surface, shape and moving parent. A pastry and a flower can share one instance batch.
struct FStreetKit
{
	AActor* Stage;
	TMap<FName,TObjectPtr<USceneComponent>>& Groups;
	TMap<FString,UInstancedStaticMeshComponent*> Batches;
	int32 Pieces = 0;

	USceneComponent* Group(FName Name, FVector At, FName Parent = NAME_None, float Yaw = 0)
	{
		auto* Node = NewObject<USceneComponent>(Stage);
		if (Parent.IsNone()) Stage->SetRootComponent(Node);
		else Node->SetupAttachment(Groups.FindChecked(Parent));
		Node->SetRelativeLocationAndRotation(At,FRotator(0,Yaw,0));
		Node->RegisterComponent();
		Groups.Add(Name,Node);
		return Node;
	}

	void Part(FName Parent, const TCHAR* Color, FVector At, FVector Size, const TCHAR* Shape=TEXT("Cube"),
		FRotator Rot=FRotator::ZeroRotator)
	{
		const FString Key = Parent.ToString()+TEXT("/")+Color+TEXT("/")+Shape;
		auto*& Mesh = Batches.FindOrAdd(Key);
		if (!Mesh)
		{
			Mesh = NewObject<UInstancedStaticMeshComponent>(Stage);
			Mesh->SetupAttachment(Groups.FindChecked(Parent));
			Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			Mesh->SetCanEverAffectNavigation(false);
			Mesh->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,*(FString(TEXT("/Engine/BasicShapes/"))+Shape)));
			Mesh->SetMaterial(0,LoadObject<UMaterialInterface>(nullptr,*(FString(TEXT("/Game/Atlas/Blockout/M_"))+Color)));
			Mesh->RegisterComponent();
		}
		Mesh->AddInstance(FTransform(Rot,At,Size/100.0));
		++Pieces;
	}

	UBoxComponent* Box(FName Parent, FVector At, FVector Extents, bool Solid=false)
	{
		auto* Box = NewObject<UBoxComponent>(Stage);
		Box->SetupAttachment(Groups.FindChecked(Parent));
		Box->SetRelativeLocation(At);
		Box->InitBoxExtent(Extents);
		Box->SetGenerateOverlapEvents(false);
		Box->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
		Box->SetCollisionResponseToAllChannels(Solid ? ECR_Block : ECR_Ignore);
		Box->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
		Box->RegisterComponent();
		return Box;
	}
};
