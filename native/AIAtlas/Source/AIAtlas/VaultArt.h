#pragma once

#include "StreetKit.h"

namespace ChannelArt
{
void Rod(FStreetKit& K,FName G,const TCHAR* Dye,FVector A,FVector B,double W);
void Ring(FStreetKit& K,FName G,const TCHAR* Dye,FVector P,FVector U,FVector V,double W,int N);
void Glow(FStreetKit& K,FName G,FVector At,FLinearColor Tint,float Power,float Range);
}

namespace VaultArt
{
using namespace ChannelArt;
constexpr auto Drum=TEXT("Cylinder");
constexpr auto Orb=TEXT("Sphere");
constexpr auto Horn=TEXT("Cone");
constexpr auto Brass=TEXT("bronze");
constexpr auto Wall=TEXT("midnight");
constexpr auto Purple=TEXT("iris");
constexpr auto Light=TEXT("lilac");
constexpr auto Fire=TEXT("sun");
constexpr auto Azure=TEXT("sparkle");
const FName Clamps[]={"LeftClamp","RightClamp"};
inline FName Plate(int Row,int Lane) { return FName(*FString::Printf(TEXT("Plate%d_%d"),Row,Lane+1)); }
inline void Bell(FStreetKit& K,FName G)
{
	for (int I=0; I<9; ++I)
	{
		const double R=I<6 ? 143.+I*8 : 190.+(I-6)*28;
		K.Part(G,I==2 || I>=7 ? TEXT("gold") : Brass,{0,0,83.-I*19},{R,R,22},Drum);
	}
	K.Part(G,Fire,{0,0,-81},{249,249,9},Drum);
	K.Part(G,Brass,{0,0,-102},{59,59,69},Orb);
	K.Part(G,Brass,{0,0,98},{142,142,97},Orb);
	Ring(K,G,TEXT("gold"),{0,0,156},{0,36,0},{0,0,38},14,12);
	for (int I=0; I<8; ++I)
	{
		const FRotator R(0,I*45,0);
		K.Part(G,Fire,R.RotateVector({96,0,-8}),{12,32,32},TEXT("Cube"),FRotator(0,I*45,45));
	}
}
}
