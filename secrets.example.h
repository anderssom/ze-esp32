// Copie este arquivo para secrets.h e preencha com os seus dados.
#pragma once

#define WIFI_SSID "SUA-REDE-2.4GHZ"
#define WIFI_PASS "SUA-SENHA"

// Gemini: crie a chave em https://aistudio.google.com/apikey
#define GEMINI_KEY "SUA-CHAVE-GEMINI"
#define GEMINI_MODEL "gemini-3.1-flash-lite"

// Deepgram: so transcricao. O Aura (voz deles) nao fala portugues,
// entao quem fala a resposta continua sendo o Android.
#define DEEPGRAM_KEY "SUA-CHAVE-DEEPGRAM"
#define DEEPGRAM_URL "https://api.deepgram.com/v1/listen" \
                     "?model=nova-2&language=pt-BR&smart_format=true&punctuate=true"

// Linhares - ES
#define CIDADE "Sua-Cidade"
#define LAT "-19.39"
#define LON "-40.07"
