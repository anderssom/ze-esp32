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

// Opcional: luz e ventilador CozyLife. IP de cada um; fixe no roteador para nao mudar.
// #define LUZ_IP  "192.168.0.50"
// #define VENT_IP "192.168.0.51"

// Opcional: ar-condicionado e bomba pela nuvem da Tuya. A pagina pede ZE_SENHA antes de mexer neles.
// #define TUYA_ID     "access id"
// #define TUYA_SECRET "access secret"
// #define TUYA_HOST   "openapi.tuyaus.com"
// #define TUYA_HUB    "id do controle universal"
// #define TUYA_AR     "id do ar"
// #define TUYA_BOMBA  "id do interruptor da bomba"
// #define TUYA_ASP1   "id do aspirador 1"
// #define TUYA_ASP2   "id do aspirador 2"
// #define ZE_SENHA    "123456"

// Opcional: criar no Task Master, no DevKanban e na Agenda (Neon). A chave e a registrada com banco/ze.sql de cada app.
// #define TASK_CHAVE "64 caracteres hexadecimais ao acaso"   // openssl rand -hex 32
// #define TASK_NEON  "ep-nome-do-projeto|c-2.sa-east-1.aws.neon.tech"
// #define DEV_CHAVE  "outra chave"
// #define DEV_NEON   "ep-nome-do-projeto|c-2.sa-east-1.aws.neon.tech"
// #define AGENDA_CHAVE "outra chave"
// #define AGENDA_NEON  "ep-nome-do-projeto|c-18.us-east-1.aws.neon.tech"

// Opcional: uso fora de casa, por um EMQX Serverless (plano gratuito) e a pagina de docs/ no GitHub Pages.
// #define REMOTO_HOST   "xxxx.ala.us-east-1.emqxsl.com"
// #define REMOTO_USER   "usuario"
// #define REMOTO_PASS   "senha"
// #define REMOTO_CHAVE  "64 caracteres hexadecimais ao acaso"   // openssl rand -hex 32
// #define REMOTO_CASA   "16 caracteres hexadecimais ao acaso"   // openssl rand -hex 8
// #define REMOTO_PAGINA "https://SEU-USUARIO.github.io/ze-esp32/"
