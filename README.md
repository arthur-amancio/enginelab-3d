# EngineLab 3D

Laboratório de motores para a feira de ciências de **04/12/2026**. Aplicação estática em português brasileiro, com TypeScript, JavaScript, Vite, Three.js e Web Audio API. Sem serviços remotos em tempo de execução, contas ou banco de dados.

O MVP integra o **modelo original do Engine Atlas** à física e à síntese do **Engine Sound Simulator**. Não substitui o motor detalhado por uma geometria simplificada.

![Interface do EngineLab 3D](docs/images/simulacao-desktop.png)

## Começar no Windows

Pré-requisitos: **Node.js 22 LTS ou superior**, Chrome/Edge atualizado e aceleração gráfica habilitada. Git é necessário apenas para clonar; também é possível baixar o ZIP da branch da PR.

No PowerShell ou Prompt de Comando:

```powershell
git clone --branch feat/mvp-enginelab https://github.com/arthur-amancio/enginelab-3d.git
cd enginelab-3d
npm ci
npm run build
npm start
```

Abra **http://localhost:3000**. Mantenha o terminal aberto. Para encerrar, pressione `Ctrl+C`.

A instalação (`npm ci`) precisa de internet **uma vez**. Depois do build, desligue a internet e execute `npm start`, ou dê dois cliques em **Iniciar-EngineLab.bat**. O iniciador usa apenas o Node.js e a pasta `dist`; não executa `npm install`, Vite ou downloads. Não abra `index.html` por duplo clique: o navegador precisa de HTTP local para carregar o GLB.

Para desenvolvimento: `npm run dev`. Para conferir o build com Vite: `npm run preview`. Ambos usam a porta 3000. Execute apenas um servidor por vez. O servidor offline de `npm start` atende somente em `127.0.0.1`.

Se a porta estiver ocupada, no PowerShell:

```powershell
$env:PORT = "3001"
npm start
```

Abra `http://localhost:3001`. `Remove-Item Env:PORT` restaura o padrão para próximos comandos.

## Levar para a feira sem internet

1. Prepare o build e instale o Node.js no computador da apresentação **antes da feira**.
2. Copie `dist`, `scripts/serve.mjs`, `Iniciar-EngineLab.bat`, `README.md`, `LICENSE` e `licenses` para a mesma pasta no computador da feira. Preserve a subpasta `scripts`.
3. Desconecte a internet. Abra `Iniciar-EngineLab.bat` e navegue até o endereço informado.
4. Teste som, ignição, partida, primeira marcha, freio, câmera lenta e desmontagem. O som só começa após uma interação na página.
5. Desative a suspensão automática do computador durante a demonstração e confira o volume das caixas de som.

A CI também produz um artefato `EngineLab-3D-offline` com esses arquivos, documentação e `COMMIT.txt`. A etapa Windows extrai esse mesmo ZIP em uma pasta com espaços e executa o iniciador real. Extraia o artefato antes de usar. **Node.js não acompanha o pacote**. `node_modules` não é necessário para executar o pacote pronto.

## Controles

### Recursos da feira

- **Combustão ampliada**, na barra de modos: corte esquemático de um cilindro com pistão, biela, virabrequim, válvulas, faísca e setas de fluxo. Escolha entre os quatro cilindros, pause, ajuste a velocidade ou arraste o ângulo. Usa o mesmo relógio didático e a mesma cinemática do modelo 3D; as proporções do corte são ilustrativas. Feche com × ou Escape.
- **Dinamômetro**, na mesma barra: gráfico de referência de torque (N·m) e potência (kW), com eixos separados e marcador que acompanha o RPM. Arrastar a rotação ou escolher 4.000/5.500 RPM ativa investigação manual. Marque “Acompanhar RPM” para voltar ao estado ao vivo. A curva é a nominal configurada em `src/config.ts`, não uma medição de torque sob carga, e não inclui perdas ou posição do acelerador. A potência é calculada por `T × RPM × 2π / 60.000`.
- **Explicações das peças**: continuam por clique no modelo ou na lista, com função, localização e consequências das falhas. Não há quiz ou pontuação.

Referências funcionais: exploração livre do [Engine Atlas](https://github.com/SampleSize1/Engine-Atlas), curvas de torque do [Engine Sound Simulator](https://github.com/VinZu17/Engine-Sound-Simulator) e conceito de bancada do [Engine Simulator](https://github.com/ange-yaghi/engine-sim). Os painéis novos são implementação local; não incorporam o simulador C++ nem acrescentam dependências ou serviços remotos.

| Tecla | Ação |
| --- | --- |
| `R` | Liga/desliga a ignição |
| `E`, segurar | Motor de partida; requer ignição e neutro ou embreagem pressionada |
| `Espaço`, segurar | Acelerador |
| `B`, segurar | Freio |
| `C`, segurar | Pedal da embreagem pressionado: desacopla motor e rodas |
| `↑` / `↓` | Sobe/reduz marcha; exige pedal da embreagem ≥ 85% |
| `X` | Raio X |
| `1` / `2` / `3` | Simular / câmera lenta / explorar peças |
| Arrastar / roda do mouse / pinça | Orbitar / aproximar o modelo |

Todos os comandos de condução têm botões na interface. Segure os botões de partida e dos pedais; ao soltar, a entrada termina. Os **controles deslizantes mantêm o valor** e permitem dosagem gradual, inclusive no celular. 100% de embreagem significa pedal pressionado, transmissão desacoplada. Uma tecla ou botão de pedal pressionado prevalece sobre seu controle deslizante.

Para arrancar: `R`, segure `E` até pegar, pressione `C`, pressione `↑`, acelere e solte a embreagem gradualmente pelo controle deslizante. Soltar a embreagem abruptamente sob carga pode apagar o motor. Para parar sem apagar, pressione a embreagem e o freio. `Reiniciar bancada` zera os comandos, velocidade, RPM e marcha. Ao perder foco ou ocultar a aba, os pedais são liberados para evitar entradas presas; a aba oculta pausa a simulação e o áudio, sem tentar recuperar o tempo perdido.

## Três modos, um motor

- **Simular:** ignição, partida, torque, limitador, transmissão manual N–6, embreagem, freio, RPM, velocidade e som. Pistões, bielas, válvulas, molas, comandos e virabrequim usam o mesmo ângulo físico.
- **Ciclo em câmera lenta:** relógio visual independente de 35/70/140 graus por segundo, pausa e controle do ângulo de 0–720°. Funciona com o motor desligado. As cores mostram admissão, compressão, combustão e escape nos quatro cilindros. A física e o som continuam em velocidade normal e a telemetria permanece visível. Ao voltar à simulação, o modelo retoma a fase física.
- **Explorar peças:** seleção por clique ou lista pesquisável; filtros por sistema; nome, função, localização e falhas em português. 211 peças visuais, 61 tipos/unidades educacionais organizados em 58 grupos. Desmontagem contínua em três estágios, preservando os deslocamentos do Atlas. A desmontagem é uma visualização e não desmonta fisicamente a transmissão.

Motor único: genérico 2.0 L, quatro cilindros em linha, DOHC 16V, diâmetro/curso 86 × 86 mm, ordem 1–3–4–2, marcha lenta 850 RPM, limitador 6.500 RPM. A curva de torque é ilustrativa e compatível com um motor aspirado genérico.

## Verificação

```powershell
npm test
npm run build
```

Para as regressões específicas de projetor/atalhos/áudio no **build pronto**, deixe `npm start` em outro terminal e execute `node tests/demo.mjs` com `BASE_URL=http://localhost:3000`. O resultado fica em `test-results/demo/report.json`. O teste instrumenta APIs nativas do navegador sem acrescentar ganchos ao bundle.

Para os testes de navegador, deixe `npm run dev` em outro terminal. No Windows, use o executável do Chrome instalado:

```powershell
$env:CHROMIUM_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
npm run test:browser
```

Se o Chrome estiver em outro local, ajuste o caminho. Alternativa: `npx playwright install chromium` e configure `CHROMIUM_PATH` para o executável instalado. No ambiente Linux de desenvolvimento, o padrão é `/usr/bin/chromium`.

Para verificar o **build de produção**, deixe `npm start` em outro terminal e execute:

```powershell
$env:PRODUCTION = "1"
npm run test:browser
Remove-Item Env:PRODUCTION
```

A suíte de navegador cobre carga do GLB, teclado, botões, embreagem/câmbio, movimento/freio, Web Audio, relógio educacional, desmontagem, busca, reinício e responsividade em 390/768/1440 px. Bloqueia solicitações externas e falha em erros JavaScript ou HTTP. As capturas ficam em `test-results`.

Nos projetores, os controles principais cabem em 1366×768 e 1920×1080, com zoom do navegador em 100%. Notas longas de peças mantêm rolagem no painel. Depois de usar sliders, `R`, `E`, `B`, `C`, `X` e os modos continuam ativos; `←`/`→` ajustam o slider e `↑`/`↓` comandam o câmbio. Nos seletores, as setas continuam navegando pelas opções; na busca, as letras continuam sendo texto. Botões com foco mantêm Enter/Espaço e a navegação por Tab.

Veja também o [roteiro de 90 segundos, conferência do notebook e plano B](docs/DEMO-90-SEGUNDOS.md).

Os testes de física/cinemática verificam partida, intertravamentos, marcha lenta, limitador, aceleração, freio, apagamento sob carga, reinício, estabilidade temporal, curso de 86 mm, fase das válvulas, comando a meia rotação e integridade SHA-256 do GLB. Veja [docs/VALIDACAO.md](docs/VALIDACAO.md) para o registro de execução e limites do teste no Windows.

## O que foi reaproveitado

| Origem | Módulo | Integração |
| --- | --- | --- |
| Engine Atlas | `engine.glb` | Copiado byte a byte; 211 peças originais, sem conversão |
| Engine Atlas | `data.js`, `lang/pt.json` | Metadados, paleta, desmontagem, nomes e notas locais; dados convertidos para JSON |
| Engine Atlas | `machine.js` | Cinemática de pistões, bielas, virabrequim, comandos, válvulas e molas extraída/adaptada em `src/atlas/kinematics.js`; desmontagem em `AtlasRenderer.ts` |
| Engine Sound Simulator | `core/Engine.ts`, `core/types.ts` | Curva de torque, eficiência volumétrica, pulsos, freio-motor, partida e contratos |
| Engine Sound Simulator | `core/Vehicle.ts`, `core/Drivetrain.ts` | Adaptados para estado compartilhado, embreagem manual, governador limitado, intertravamentos e repouso estável |
| Engine Sound Simulator | `audio/SynthEngine.ts` | Sintetizador original; `LabAudio.ts` controla volume, partida e saída com compressor |

O estado retornado por `Vehicle.getState()` é a **única fonte de estado físico**. `Engine` e `Drivetrain` compartilham a mesma referência; áudio, telemetria e renderizador leem esse estado. O estado de apresentação guarda somente modo, câmera/desmontagem e relógio didático. Não há duas simulações concorrentes. A física usa subpassos de até 1/240 s e limita intervalos de quadro.

## Créditos e licenças

- [Engine Atlas](https://github.com/SampleSize1/Engine-Atlas), **SampleSize_1**. Commit-base `58e90ad57a3ba45de587af609793652b67bcad5c`. Código MIT: [licença original](licenses/Engine-Atlas-MIT.txt).
- **Modelo `engine.glb`: © SampleSize_1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**, proveniente do Engine Atlas. Arquivo original sem alterações. A aplicação aplica movimento, transparência e destaques em tempo de execução. SHA-256: `7a0a91513680116834f9c53f1ea88e26e44ae5ee8c082e91c47605889b23cc15`.
- [Engine Sound Simulator](https://github.com/VinZu17/Engine-Sound-Simulator), **Muhammad Munji / VinZu17**. Commit-base `b10780a3c99ea4054e7e7158933dd133460fdca9`. [MIT original](licenses/Engine-Sound-Simulator-MIT.txt).
- [Three.js](https://threejs.org/), MIT: [licença](licenses/three-MIT.txt).
- Meshoptimizer / MeshoptDecoder, **Arseny Kapoulkine**, MIT: [licença](licenses/meshoptimizer-MIT.txt). Decoder incluído localmente via Three.js; não usa CDN.
- Código novo do EngineLab 3D: MIT, [LICENSE](LICENSE). As licenças originais e os créditos do modelo permanecem aplicáveis aos componentes correspondentes. O modelo **não** é relicenciado sob MIT.

Os créditos também estão acessíveis na própria aplicação, no rodapé.

## Limitações do MVP

- Física educacional aproximada: sem termodinâmica, temperatura, desgaste, pneus detalhados, ré, inclinação de pista ou diagnóstico. Apenas o motor I4 e seis marchas à frente.
- Som sintetizado em osciladores/ruído, não uma gravação calibrada. O som do motor de partida é uma aproximação. A fase das peças é física, mas os osciladores do áudio acompanham RPM/carga sem travamento amostra a amostra ao virabrequim.
- A corrente de distribuição conserva a malha original estática; não há simulação de seus elos. Os comandos/engrenagens e as demais peças móveis com metadados cinemáticos são animados.
- A desmontagem em funcionamento é ilustrativa. As colunas de gás aparecem com o motor montado; a câmera lenta não representa o RPM mostrado na telemetria.
- Os modos de quiz, voz, múltiplos motores, amostras de áudio e persistência do Atlas/Simulator foram deixados fora do MVP.
- Exige WebGL/WebAssembly e Web Audio. Celulares com GPU fraca podem reduzir a fluidez. Use Chrome/Edge recente com aceleração gráfica.
- Windows: a CI `windows-offline` valida Node.js 22 e o ZIP em pasta com espaços, separado das dependências de teste. Os relatórios e capturas são publicados em `validacao-windows-offline`. Isso não constitui teste de escuta nem teste do projetor/notebook físico da feira; faça essa conferência antes de 04/12/2026.
