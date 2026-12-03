# Expansão I4 + V12 + V8 — separada do pacote estável

A branch `feat/engine-profiles-expansion` parte de `fc8a22f446dab26fa3e41959b374fa1cf264827f`. A PR #1, a branch `feat/mvp-enginelab`, a main e o [ZIP Windows estável](https://github.com/arthur-amancio/enginelab-3d/actions/runs/47093438925/artifacts/15711772696) não são alterados por esta expansão. Use o pacote estável como plano B.

## Perfis genéricos, sem marca comercial

| Perfil | Geometria exibida | Ordem de ignição | Eventos por ciclo | Lenta / limite | Torque de pico aproximado |
| --- | --- | --- | --- | --- | --- |
| I4 Atlas 2.0 (padrão) | GLB original detalhado, 211 peças | 1–3–4–2 | 4, a cada 180° | 850 / 6.500 RPM | 195 Nm @ 4.000 RPM |
| **V12 6.0, destaque** | Esquema próprio, duas bancadas de seis a 60° | 1–4–3–6–5–12–11–10–9–8–7–2 | 12, a cada 60° | 750 / 7.500 RPM | 570 Nm @ 5.000 RPM |
| V8 5.0 cross-plane | Esquema próprio, duas bancadas de quatro a 90° | 1–8–4–3–6–5–7–2 | 8, a cada 90° no total | 700 / 6.000 RPM | 465 Nm @ 3.500 RPM |

O I3 inicialmente estudado foi preservado apenas como referência de código em `src/i3-reference.ts`; não integra o seletor nem é apresentado como perfil validado. A prioridade é comparar I4 e V12.

O V12 usa pares de bielas por moente. Seus seis moentes têm fases relativas 30°, 270°, 150°, 150°, 270°, 30°: três planos a 120°. No V8, as fases são 45°, 135°, 315°, 225°: quatro planos a 90°. A pequena separação axial das bielas de um par evita superposição. Números ímpares estão na bancada A (ciano), pares na B (âmbar). A numeração é didática e interna a estes perfis, não segue a documentação de uma montadora.

A posição do pistão usa curso, raio do moente e comprimento de biela constante; o PMS de combustão corresponde ao `fireAt` do cilindro. Os modelos novos mostram pistões, bielas, virabrequim, cilindros e duas válvulas simplificadas por cilindro. Não representam um motor comercial de 24/48 válvulas detalhado. A separação das peças é ilustrativa. O I4 conserva os metadados e a desmontagem original do Atlas.

## Áudio sintetizado, não gravação

`PulseDSP.js` roda tanto no AudioWorklet da aplicação quanto na geração das amostras WAV. Cada cilindro excita um pulso na sua fase de ignição em 720°. A classe recebe fotografias do estado físico e extrapola a fase entre quadros com correção suave, sem mudar o relógio físico. A câmera lenta tem relógio visual próprio; não reduz o áudio nem o RPM real.

- I4: escape intermediário, ressonância de referência 165 Hz, pulsos de duração intermediária.
- V12: 12 eventos por ciclo, referência 220 Hz, decaimento mais curto, pouca irregularidade; as duas bancadas têm eventos uniformes a 120° em cada banco.
- V8: referência 82 Hz, decaimento longo, maior variação e atraso relativo entre escapes. O cross-plane tem eventos totais uniformes, mas **cada bancada tem intervalos desiguais** (90/180/270°).
- Carga altera amplitude, admissão e corte de frequência; partida tem ruído mecânico e pulsos de compressão; desacelerar e trocar marchas seguem o RPM/carga da física, sem uma faixa de áudio pré-gravada.
- Ataque, volume e fechamento são suavizados; o sinal é limitado abaixo de escala completa. A troca limpa vozes/filtros, e só é aceita com veículo parado, RPM zero, neutro e ignição desligada. O reset da bancada também zera o estado.
- Se o áudio deixar de receber atualizações por 250 ms, fecha a saída. O grafo de áudio é criado uma única vez, inclusive em interações rápidas de ignição/partida.

A caracterização pretende ser mais convincente e distinta que um oscilador simples; não é uma reconstrução acústica calibrada, não inclui escapamentos de marcas específicas, e o timbre ainda requer escuta nas caixas da feira. Não há gravações nem assets de licença incerta.

## Amostras comparáveis para escuta

O ZIP contém `audio-demonstracao/` com nove WAVs estéreo PCM 16-bit, 48 kHz: partida (3 s), lenta (3 s) e aceleração/alívio/retomada (5 s), para cada perfil. Os estímulos e o volume de 70% são os mesmos; a resposta mecânica de cada perfil difere. Os arquivos têm desligamento/fade final e métricas de pico/RMS em `metricas.json`. A mudança de carga na amostra não é uma gravação de caixa de câmbio.

Geração reproduzível: `npm run audio:samples`. Não foi realizada escuta humana pelo agente. Compare primeiro `atlas-i4-lenta.wav` com `v12-60-lenta.wav`, depois as acelerações, em volume moderado.

## Validação e evidências

- Testes existentes continuam cobrindo Atlas, integridade do GLB, partida, transmissão, foco e layouts.
- `tests/profiles.test.ts`: ordens/intervalos de ignição, PMS, curso, comprimento de biela, bancadas/moentes, física por perfil, troca segura mantendo a referência do estado e distinção/limites/silêncio do DSP.
- `tests/profiles-browser.mjs`: seleção real, identificação do modelo, quatro tempos e bancadas, busca/desmontagem, partida, recusa de troca ligada, aceleração/limitador, marchas, retomada, freio, desligamento e ausência de resíduos. Bloqueia qualquer chamada externa. Observa AudioWorklet e saída real por APIs nativas, sem adicionar ganchos ao bundle entregue.
- A CI gera **EngineLab-3D-expansao-offline**, distinto do pacote estável, e o job Windows usa o `.bat` real, Node 22, ZIP extraído em pasta com espaços e sem dependências no runtime. O resultado efetivo deve ser conferido no job verde e nos relatórios `validacao-windows-expansao`, incluindo a subpasta `profiles` com JSON, medições e capturas em 1366×768 e 1920×1080. `COMMIT.txt` identifica o SHA testado.

No notebook ainda requer teste físico: Node instalado, modo avião e recarga, GPU/fluidez, escala/zoom do projetor, seleção de saída HDMI/alto-falantes, volume, estalos percebidos e qualidade sonora. Não trate automação de sinal como teste de escuta.

## Comparação de 60 segundos em PT-BR

1. **0–15 s — I4:** montado, `R` e segure `E`; acelere brevemente. “Quatro cilindros: quatro combustões em duas voltas.”
2. **15–25 s — troca segura:** desligue, espere RPM zero e neutro; selecione **V12 destaque didático**. “Agora são duas bancadas de seis; este desenho é um esquema, não o Atlas detalhado.”
3. **25–40 s — V12:** ligue/dê partida e acelere; mostre RPM e mudança do timbre. “Doze combustões por ciclo, uma a cada 60 graus.”
4. **40–55 s — quatro tempos:** abra câmera lenta, pause se necessário, aponte A e B e as cores. “O ciclo visual desacelera para estudo; o som e os números continuam na velocidade da simulação.”
5. **55–60 s — encerrar:** desligue. Se qualquer detalhe da expansão falhar, abra o ZIP estável `fc8a22f` em sua pasta separada e siga a demo I4 já validada. Nunca execute os dois servidores na porta 3000 ao mesmo tempo.

## Créditos

Geometrias novas, DSP por pulsos e WAVs gerados: EngineLab 3D, MIT. Física/torque/transmissão e conceitos de pipeline de áudio derivados de **Engine Sound Simulator**, Muhammad Munji/VinZu17, MIT. Modelo I4, metadados e cinemática: **Engine Atlas**, SampleSize_1, código MIT; `engine.glb` CC BY 4.0, intacto. Three.js e MeshoptDecoder: MIT. Todas as licenças e atribuições continuam no ZIP.
