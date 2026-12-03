# Inventário e fontes — revisão de 03/12/2026

## Engine Atlas: inventário antes de editar

https://github.com/SampleSize1/Engine-Atlas, `58e90ad57a3ba45de587af609793652b67bcad5c`. Consulta do upstream em 03/12/2026: somente branch `main`, sem tags ou releases. A árvore contém **um arquivo de modelo completo**, `engine.glb` (1.759.536 bytes): I4 genérico 2,0 L, DOHC, 16 válvulas, 86 × 86 mm. São 211 malhas, 58 grupos de peças; descrições, traduções e variações de peças não são outros motores. Não há catálogo de V12/V8 completos no repositório. Arquivos reutilizáveis: GLB, `data.js`, `machine.js`, tradução PT e código de exploração/desmontagem.

Código MIT © 2026 SampleSize_1; **modelo CC BY 4.0 © SampleSize_1**, atribuição e licença preservadas no ZIP. GLB byte a byte original: SHA256 `7a0a91513680116834f9c53f1ea88e26e44ae5ee8c082e91c47605889b23cc15`. Renderização, realces e transformações não regravam o arquivo. Mantém identificação, desmontagem em camadas e animação original.

## V12 efetivamente integrado

https://github.com/hrlpavan/hrl-v12-engine, `512fd7c8c0fc1c3d4eead0c080c0a429df1d1c55`. Fonte: `scene3d.js` (montagem em Three.js) e constantes geométricas de `kinematics.js`. MIT © 2026 Pavan Kumar Sadashiv (HRL Labs), texto em `licenses/hrl-v12/`.

É **geometria procedural detalhada reutilizada**, não um GLB do Atlas, digitalização, CAD homologado ou réplica certificada de um fabricante. Montagem com bloco, 12 pistões/bielas, seis moentes, duas bancadas de seis a 60°, quatro comandos, 48 válvulas, molas, correias, dois turbos, coletores, admissão, injeção, escape e lubrificação. Não é o esquema simplificado de `1123f20` nem um I4 renomeado. A montagem adaptada tem mais de 500 malhas e 160 mil triângulos; peças rígidas de mesmo material foram agrupadas para reduzir chamadas de desenho.

Mudanças: integração à câmera/renderizador e estado únicos; remoção do carregamento de emblema/logotipo, moeda, tour, termodinâmica e alegações comerciais da interface; materiais ajustados ao fundo escuro; referência angular corrigida nos seis moentes e bielas; articulação de pistões e 48 válvulas conforme fase 720°; comandos em meia rotação. Bancada A: cilindros 1–6, B: 7–12. Ordem: 1–12–5–8–3–10–6–7–2–11–4–9. Curso 90,4 mm, diâmetro 89 mm, biela 162 mm. As propriedades metalúrgicas/temperaturas e alegações de marca do upstream não são exibidas nem validadas.

Exploração em 13 categorias e **desmontagem por conjuntos**: não equivale às 211 peças individualizadas do Atlas. Cores dos tempos, levantamento das válvulas e desmontagem são explicações didáticas. Correias não simulam deformação; lubrificação, arrefecimento e turbos são geometria, sem termodinâmica correspondente no veículo. Sem texturas/imagens externas: materiais gerados pelo código MIT. Não se redistribui o logo do upstream.

V8/I3 não integram este catálogo: não foi encontrado e validado a tempo um segundo asset detalhado correspondente com direitos suficientes. Os esquemas anteriores continuam no backup da PR #2; priorizaram-se I4 e V12. Fontes de jogos, vídeos, assets de lojas sem autorização de redistribuição e modelos com cláusula sem derivados foram excluídos.

## Áudio: comparação e caminho escolhido

- **VinZu17/Engine-Sound-Simulator** `b10780a3c99ea4054e7e7158933dd133460fdca9`, MIT: física/transmissão existentes mantidas. `src/audio/EngineSound.ts` fornece o padrão de mixer com loops simultâneos e interpolação RPM/carga, adaptado em `LabAudio.ts`/`bank-mix.ts`. `SynthEngine.ts` e seu fallback de osciladores não fornecem um banco de gravações de motores licenciado; não foram usados como melhoria de áudio.
- **ange-yaghi/engine-sim** `85f7c3b959a908ed5232ede4f1a4ac7eafe6b630`, MIT © 2022 Ange Yaghi. Simulador nativo com combustão, fluxos e escape. Os presets próprios de Ange dos arquivos `assets/engines/atg-video-1/04_hayabusa.mr` e `assets/engines/atg-video-2/12_ferrari_412_t2.mr` foram adaptados e guardados em `audio-source/`. Não são reprodução acústica dos veículos originais.
- **Vangardo/engine-sim-unity-audio** `77080ca72765e72123038b916af9950e29793728`, MIT © 2026 Vangardo e © 2022 Ange Yaghi: gerador headless, captura PCM, fixação por dinamômetro e construção de loops com costura em ciclos completos. Código compilado localmente; patch Linux reproduzível incluído. Presets comunitários do gerador com autoria adicional não esclarecida foram excluídos.
- Dependências do gerador: `simple-2d-constraint-solver` e Piranha, Ange Yaghi, MIT. Textos incluídos. O diretório vendorizado do Piranha não trazia o texto; foi obtido do repositório oficial https://github.com/ange-yaghi/piranha/blob/master/LICENSE (© 2022 Ange Yaghi). CMake, GCC, Flex/Bison e m4 são ferramentas de compilação; não são instalados nem distribuídos no runtime.
- Respostas ao impulso `audio-source/*-ir.wav`: filtros analíticos próprios EngineLab, MIT, sem gravações. Não foi necessário assumir direitos sobre os WAV da biblioteca original. Sem samples comerciais nem gravações de terceiros.

Bancos **gerados no simulador**, não gravações: PCM 16 bits, mono, 48 kHz; cinco RPM × três cargas por motor (15 loops), mais partida e desligamento. I4: 850/1500/2500/4000/6000; V12: 750/1500/2500/4000/5700 RPM; cargas 0/50/100%. Alvos fixados pelo dinamômetro nativo, RPM medido e qualidade de costura em cada `EngineAudioBank.json`. O giro livre do preset nativo não é o governador do aplicativo: a lenta é fixada no banco e na física do veículo. Partida usa a seção de arranque do clip, que se mistura aos loops assim que a física pega; desligamento termina ao RPM zero. Os clips nativos de partida também contêm uma cauda não usada integralmente na aplicação.

Mixer local: até quatro vizinhos ativos, pitch = RPM/RPM de origem, ganhos normalizados cuja soma é 1, suavização de pitch e amplitude, fades e descarte dos nós antigos ao trocar. Volume e forma de onda continuam na interface. O áudio responde ao RPM/carga físicos e ao alívio/retomada nas marchas. **Loops não mantêm fase exata de cada combustão com o pistão mostrado**, nem reproduzem caixa real, turbo, reverberação do recinto ou timbre certificado. O modo lento só altera a animação didática, não o som/física.

## Evidência e limites da comparação

`audio-demonstracao/`: seis pares WAV antes/depois, mesma trajetória RPM/carga, normalizados ao mesmo RMS por par, pico < 0,85. Antes: PulseDSP e perfis exatos de `1123f20`; depois: grafo atual renderizado pela Web Audio API em OfflineAudioContext, com os mesmos bancos do ZIP. `metricas.json` registra nível, duração e `listeningTest: false`. Não houve escuta humana pelo agente. Mudança técnica verificada: saída nativa de fluxos/combustão com carga e escape, substituindo o oscilador de pulsos anterior; preferência de timbre requer ouvir os arquivos no notebook/caixas.

Capturas antes/depois em `docs/images/`: baseline em checkout separado de `1123f20`; depois no código desta PR. Testes verificam 12 pistões, 48 válvulas, quatro comandos, comprimento constante de bielas, moentes compartilhados, painéis nas duas resoluções, frequência/pitch e ausência de sinal residual. Navegador instrumenta APIs nativas apenas no teste; não há telemetria fictícia no produto.

Referência experimental adicional: `*-vinzu-upstream-referencia.wav` renderiza o `SynthEngine.ts` original do VinZu17 na mesma trajetória de aceleração. O código da referência é mantido em `audio-source/reference/`, fora do bundle de produção, sob MIT. Permite comparar os três caminhos sem exigir instalação de nenhum simulador pelo Arthur; a escolha dos bancos nativos não implica aprovação subjetiva por escuta.
