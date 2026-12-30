#include "AIAtlasCharacter.h"
#include "StreetKit.h"
#include "Components/SkeletalMeshComponent.h"
#include "AtlasFolio.h"

void AAIAtlasCharacter::Dress()
{
	auto* Suit=NewObject<USceneComponent>(this);
	Suit->SetupAttachment(GetRootComponent());
	Suit->RegisterComponent();
	Clothes.Add("Suit",Suit);
	FStreetKit K{this,Clothes,{}};
	auto Sphere=TEXT("Sphere");
	auto Round=TEXT("Cylinder");
	K.Group("Cowl",{},"Suit");
	K.Group("Cape",{},"Cowl");
	K.Group("Hair",{},"Suit");
	K.Part("Hair",TEXT("umber"),{-1,0,7},{25,23,18},Sphere);
	for (int I=0; I<9; ++I)
	{
		const double T=(I-4)*.46;
		K.Part("Hair",I%3 ? TEXT("umber") : TEXT("cedar"),{-8*FMath::Cos(T),8*FMath::Sin(T),5.-2*(I%2)},
			{11,9,18.-I%3},Sphere,FRotator(18,0,22));
	}
	K.Part("Cowl",TEXT("ink"),{0,0,-13},{39,47,44},Sphere);
	K.Part("Cowl",TEXT("teal"),{-3,0,2},{44,61,20},Sphere);
	K.Part("Cowl",TEXT("brass"),{-2,0,2},{46,62,6},Sphere);
	K.Part("Cowl",TEXT("teal"),{-6,0,7},{39,45,19},Sphere);
	K.Part("Cowl",TEXT("jade"),{-12,0,9},{32,38,14},Sphere);
	K.Part("Cowl",TEXT("brass"),{0,0,-33},{35,42,8},Round);
	for (int D : {-1,1})
	{
		K.Part("Cape",TEXT("teal"),{0,D*13.,-24},{6,29,55},TEXT("Cube"),FRotator(0,0,-D*4));
		K.Part("Cape",TEXT("brass"),{0,D*27.,-24},{6.4,1.6,54},TEXT("Cube"),FRotator(0,0,-D*4));
		FName Half=D<0 ? "LeftFold" : "RightFold";
		K.Group(Half,{0,14.*D,-48},"Cape");
		K.Part(Half,TEXT("teal"),{0,D*2.,-12},{5.7,29,33},TEXT("Cube"),FRotator(0,0,-D*8));
		K.Part(Half,TEXT("brass"),{0,D*3.8,-25},{6,29,2},TEXT("Cube"),FRotator(0,0,-D*8));
		K.Part(Half,TEXT("gold"),{-3,D*4.,-19},{1,4,4},TEXT("Cube"),FRotator(0,0,45));
		FName Bracer=D<0 ? "GloveL" : "GloveR";
		K.Group(Bracer,{},"Suit");
		K.Part(Bracer,TEXT("brass"),{0,0,10},{13,13,18},Round);
		for (double Z : {3.,16.}) K.Part(Bracer,TEXT("gold"),{0,0,Z},{14,14,2},Round);
	}
	K.Group("Wand",{},"Suit");
	K.Part("Wand",TEXT("umber"),{0,0,12},{3.4,3.4,45},Round);
	K.Part("Wand",TEXT("gold"),{0,0,33},{5.8,5.8,8},Round);
	K.Part("Wand",TEXT("foam"),{0,0,41},{7,7,13},Sphere);
	for (int I=2;I<23;++I)
	{
		double T=I*PI/12;
		K.Part("Cape",TEXT("gold"),{-3.3,13*FMath::Sin(T),-20+13*FMath::Cos(T)},
			{1,3.9,1.8},TEXT("Cube"),FRotator(0,0,I*15));
	}
	for (int I : {0,90})
		K.Part("Cape",TEXT("gold"),{-3.65,0,-20},{1,3.8,17},Sphere,FRotator(0,0,I));
	K.Part("Cape",TEXT("foam"),{-4,0,-20},{1,6,6},TEXT("Cube"),FRotator(0,0,45));
}

void AAIAtlasCharacter::Tailor()
{
	if (!Clothes.Num() || FirstPerson()) return;
	const auto Socket=[this](FName Bone){return GetMesh()->GetSocketLocation(Bone);};
	const float Speed=FMath::Min(1.f,GetVelocity().Size()/700.f);
	const auto* F=UAtlasFolio::Find(this);
	const double Ripple=F && F->Reduced ? 0 : FMath::Sin(GetWorld()->TimeSeconds*7.)*Speed;
	Clothes.FindChecked("Hair")->SetWorldLocation(Socket("head"));
	Clothes.FindChecked("Cowl")->SetWorldLocation(Socket("spine_05"));
	Clothes.FindChecked("Cape")->SetRelativeLocationAndRotation({-19,0,1},FRotator(-10-24*Speed,0,3*Ripple));
	Clothes.FindChecked("LeftFold")->SetRelativeRotation(FRotator(-9-13*Ripple,0,2));
	Clothes.FindChecked("RightFold")->SetRelativeRotation(FRotator(-9+13*Ripple,0,-2));
	auto Sleeve=[&](FName Group,FName Elbow,FName Wrist)
	{
		const auto Hand=Socket(Wrist);
		Clothes.FindChecked(Group)->SetWorldLocationAndRotation(Hand,FRotationMatrix::MakeFromZ(Socket(Elbow)-Hand).Rotator());
	};
	Sleeve("GloveL","lowerarm_l","hand_l");
	Sleeve("GloveR","lowerarm_r","hand_r");
	Clothes.FindChecked("Wand")->SetWorldLocationAndRotation(Socket("hand_r"),
		FRotationMatrix::MakeFromZ(GetActorForwardVector()+GetActorRightVector()*.28-FVector::UpVector*.23).Rotator());
}
