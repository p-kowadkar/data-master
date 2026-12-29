#include "EmberStreet.h"
#include "StreetKit.h"
#include "AIAtlas.h"
#include "Components/PointLightComponent.h"

void UEmberStreet::Market(FStreetKit& K)
{
	const int32 Before = K.Pieces;
	K.Group("Tea",{-1090,935,0},"Square");
	auto Trim = [&](const TCHAR* C,FVector At,FVector Size,FRotator R=FRotator::ZeroRotator)
	{
		K.Part("Tea",C,At,Size,TEXT("Cube"),R);
	};
	auto Round = [&](const TCHAR* C,FVector At,FVector Size)
	{
		K.Part("Tea",C,At,Size,TEXT("Cylinder"));
	};
	// A timber bay with an open front. The counter, rear wall and eaves share the same footprint.
	K.Box("Tea",{0,32,51},{195,121,51},true);
	K.Box("Tea",{0,144,186},{193,11,91},true);
	K.Box("Tea",{0,9,278},{214,166,16},true);
	Trim(TEXT("umber"),{0,133,158},{390,22,315});
	for (int I=-8; I<=8; ++I)
	{
		Trim(I%2?TEXT("teal"):TEXT("canal"),{I*21.,117,153},{19,15,268});
		Trim(I%2?TEXT("roof"):TEXT("brass"),{I*21.,-82,51},{20,11,82});
	}
	for (double Z : {16.,89.,225.,308.}) Trim(TEXT("umber"),{0,100,Z},{406,22,18});
	for (double Y : {-72.,115.}) for (double X : {-185.,185.})
	{
		Trim(TEXT("umber"),{X,Y,148},{18,18,296});
		Trim(TEXT("umber"),{X*.84,Y,209},{102,16,15},{X>0?48.:-48.,0,0});
		for (double Z : {18.,96.,180.,247.}) Trim(TEXT("brass"),{X,Y,Z},{22,22,11});
	}
	Trim(TEXT("umber"),{0,-40,98},{404,118,13});
	Trim(TEXT("gold"),{0,-100,96},{406,4,6});
	Trim(TEXT("umber"),{0,-88,13},{394,18,15});
	for (double X : {-77.,0.,77.})
	{
		Trim(TEXT("teal"),{X,-96,58},{67,10,74});
		Trim(TEXT("gold"),{X,-103,58},{40,4,40},{45,0,0});
		Trim(TEXT("teal"),{X,-106,58},{32,4,32},{45,0,0});
		Trim(TEXT("light"),{X,-110,58},{11,4,11},{45,0,0});
	}
	for (int I=-6; I<=6; ++I)
	{
		const double X=I*34.;
		const auto* Color = I%2 ? TEXT("roof") : TEXT("red");
		Trim(Color,{X,0,295},{34,341,7},{0,0,-16});
		Trim(TEXT("gold"),{X+15,0,299},{2,339,2},{0,0,-16});
		if (I==-2 || I==-3) continue;
		Trim(Color,{X,-164,235},{34,7,29});
		K.Part("Tea",Color,{X,-164,219},{34,7,29},TEXT("Sphere"));
		Trim(TEXT("gold"),{X,-169,223},{10,2,10},{45,0,0});
	}
	Trim(TEXT("brass"),{0,-166,247},{451,8,6});
	Trim(TEXT("gold"),{0,159,345},{454,9,12});
	// A sun medallion breaks the flat roof line, with pennants on either side.
	Trim(TEXT("teal"),{0,-158,292},{97,11,97},{45,0,0});
	Trim(TEXT("gold"),{0,-166,292},{84,8,84},{45,0,0});
	Trim(TEXT("teal"),{0,-172,292},{76,5,76},{45,0,0});
	for (int I=0; I<8; ++I)
	{
		double A = I*PI/4;
		Trim(TEXT("gold"),{29*FMath::Cos(A),-178,292+29*FMath::Sin(A)},{16,3,5},{I*45.,0,0});
	}
	K.Part("Tea",TEXT("light"),{0,-180,292},{36,6,36},TEXT("Sphere"));
	for (double D : {-1.,1.})
	{
		Trim(TEXT("umber"),{221*D,-157,285},{7,8,129});
		K.Part("Tea",TEXT("gold"),{221*D,-157,354},{16,16,20},TEXT("Sphere"));
		for (int I=1; I<7; ++I)
		{
			const double X=I*31*D;
			const double Z=350.-32.*FMath::Sin(I*PI/7);
			Trim(TEXT("brass"),{X,-157,Z},{37,4,3},{0,0,0});
			Trim(I%2 ? TEXT("teal"):TEXT("gold"),{X,-157,Z-13},{16,3,16},{45,0,0});
		}
	}
	K.Group("Loose",{-85,-166,240},"Tea");
	K.Part("Loose",TEXT("roof"),{-12,0,-28},{30,5,76},TEXT("Cube"),{16,0,0});
	K.Group("Patch",{-85,-168,228},"Tea");
	K.Part("Patch",TEXT("teal"),{0,0,0},{71,6,46});
	K.Part("Patch",TEXT("gold"),{0,-4,0},{24,4,24},TEXT("Cube"),{45,0,0});
	for (int I=-3; I<=3; ++I) K.Part("Patch",TEXT("cream"),{I*9.,-4,18},{4,2,3});
	K.Group("Soot",{-85,-166,243},"Tea");
	for (int I=-3; I<=3; ++I)
		K.Part("Soot",TEXT("ink"),{I*10.,0,-10.},{10,8,22.+(I*I%3)*19},TEXT("Cube"),{I*4.,0,0});

	// The tea seller can duck behind the pot before the fuse bursts.
	K.Group("Seller",{31,62,0},"Tea");
	auto Ball = [&](const TCHAR* C, FVector At,FVector Size){K.Part("Seller",C,At,Size,TEXT("Sphere"));};
	Ball(TEXT("cream"),{0,0,106},{89,66,102});
	Ball(TEXT("teal"),{0,-16,104},{68,50,88});
	Ball(TEXT("peach"),{0,-3,167},{58,57,65});
	Ball(TEXT("umber"),{0,6,185},{65,56,49});
	Ball(TEXT("peach"),{0,-32,162},{13,12,14});
	K.Part("Seller",TEXT("red"),{0,1,186},{65,61,9},TEXT("Cylinder"));
	for (double D : {-1.,1.})
	{
		Ball(TEXT("cream"),{41*D,-15,124},{30,53,38});
		Ball(TEXT("peach"),{43*D,-43,114},{21,24,22});
		Ball(TEXT("ink"),{11*D,-29,169},{7,5,8});
		Ball(TEXT("umber"),{10*D,-29,153},{27,13,12});
		Ball(TEXT("peach"),{28*D,0,164},{14,11,15});
	}

	for (double X : {-153.,153.})
	{
		auto* Glow = NewObject<UPointLightComponent>(Stage);
		Glow->SetupAttachment(Group("Tea"));
		Glow->SetRelativeLocation(FVector(X,-150,186));
		Glow->SetLightColor(FLinearColor(1,.62f,.31f));
		Glow->SetIntensity(950.f);
		Glow->SetAttenuationRadius(380.f);
		Glow->SetCastShadows(false);
		Glow->RegisterComponent();
		Trim(TEXT("brass"),{X,-127,220},{3,3,59});
		K.Part("Tea",TEXT("light"),{X,-127,189},{32,32,48},TEXT("Sphere"));
		for (double Z : {170.,208.}) Round(TEXT("brass"),{X,-127,Z},{31,31,6});
		Trim(TEXT("red"),{X,-127,155},{6,6,23});
		for (double Z : {135.,189.})
		{
			Trim(TEXT("umber"),{X*.78,92,Z-17},{93,55,6});
			for (int I=-1; I<=1; ++I)
			{
				Round(I ? TEXT("peach"):TEXT("teal"),{X*.78+I*26.,83,Z},{22,22,30});
				Round(TEXT("gold"),{X*.78+I*26.,83,Z+15},{24,24,5});
			}
		}
	}
	for (double X : {-23.,17.})
	{
		Round(TEXT("gold"),{X,-66,107},{32,32,3});
		Round(TEXT("cream"),{X,-66,116},{23,23,17});
		Round(TEXT("umber"),{X,-66,125},{20,20,1});
		K.Part("Tea",TEXT("cream"),{X+12,-66,118},{11,6,11},TEXT("Sphere"));
	}
	Round(TEXT("ink"),{74,-37,109},{38,38,9});
	K.Part("Tea",TEXT("brass"),{74,-37,128},{64,64,48},TEXT("Sphere"));
	Round(TEXT("gold"),{74,-37,144},{53,53,7});
	Round(TEXT("umber"),{74,-37,148},{47,47,2});
	Trim(TEXT("umber"),{91,-37,158},{5,5,44},{-32,0,0});
	for (double X : {128.,161.}) for (int I=0; I<4; ++I)
		K.Part("Tea",I%2?TEXT("gold"):TEXT("sand"),{X,-43,111.+I*11},{32,58,14},TEXT("Sphere"));

	K.Group("Rockets",{-101,-52,104},"Tea");
	for (int I=-1; I<=1; ++I)
	{
		const double H = I ? 43 : 59;
		K.Part("Rockets",TEXT("teal"),{I*21.,0,H/2},{18,18,H},TEXT("Cylinder"));
		K.Part("Rockets",TEXT("red"),{I*21.,0,H+10},{25,25,25},TEXT("Cone"));
		K.Part("Rockets",TEXT("light"),{I*21.,0,H-8},{20,20,5},TEXT("Cylinder"));
	}
	Fuse = K.Box("Rockets",{0,0,37},{38,21,40});
	K.Group("Burst",{-100,-151,228},"Tea");
	for (int I=0; I<18; ++I)
	{
		const double A = I*PI/9;
		K.Part("Burst",I%2?TEXT("light"):TEXT("foam"),{91*FMath::Cos(A),0,91*FMath::Sin(A)},
			{42,6,6},TEXT("Cube"),{I*20.,0,0});
	}
	// Low baskets, citrus and flowering vines carry the same colours out onto the paving.
	for (double D : {-1.,1.})
	{
		const double X = D*170;
		Round(TEXT("umber"),{X,-132,28},{68,68,53});
		for (double Z : {12.,48.,54.}) Round(TEXT("brass"),{X,-132,Z},{72,72,5});
		for (int I=0; I<32; ++I)
		{
			const double A=I*2.4, R=FMath::Sqrt(double(I))*5.;
			K.Part("Tea",I%3 ? TEXT("red"):TEXT("gold"),{X+R*FMath::Cos(A),-132+R*FMath::Sin(A),74-.53*R},
				{15,15,14},TEXT("Sphere"));
		}
		for (int I=0; I<27; ++I)
		{
			const double A=I*1.8;
			FVector P(D*(212+9*FMath::Sin(A)),-140+14*FMath::Cos(A),260-I*4.);
			K.Part("Tea",TEXT("leaf"),P,{22,13,16},TEXT("Sphere"),{I*31.,0,0});
			if (I%3==0) K.Part("Tea",I%2?TEXT("cream"):TEXT("roof"),P+FVector(0,-8,0),{14,13,14},TEXT("Sphere"));
		}
	}
	for (int Row=0; Row<9; ++Row) for (int Col=-5; Col<6; ++Col)
	{
		Trim((Row+Col)%3 ? TEXT("stone"):TEXT("peach"),{Col*48.+(Row%2)*22.,-163.-Row*31,-1},{46,29,3});
	}
	UE_LOG(LogAIAtlas, Display, TEXT("M3_MARKET parts=%d batches=%d"),K.Pieces-Before,K.Batches.Num());
}
