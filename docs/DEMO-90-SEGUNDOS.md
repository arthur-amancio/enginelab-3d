# Demo de 90 segundos — sexta, 04/12/2026

## Antes de abrir a feira

- Baixe o artefato `EngineLab-3D-offline` da CI aprovada do commit da PR #1. Extraia **todo** o ZIP em uma pasta local, por exemplo `C:\Feira de Ciencias\EngineLab 3D`.
- Instale Node.js 22+ antes de ficar sem internet. O Node não acompanha o ZIP. A pasta extraída não precisa de Git, `package.json`, `node_modules` nem instalação de pacotes.
- Abra `Iniciar-EngineLab.bat` e mantenha o terminal aberto. No Chrome/Edge, abra `http://localhost:3000`.
- Ajuste Windows/projetor para 1366×768 ou 1920×1080 e navegador a 100% de zoom (`Ctrl+0`). Confirme que RPM, marcha, pedais e desmontagem aparecem juntos. As notas longas de exploração têm rolagem própria.
- Ainda com tempo: desligue Wi-Fi/rede e recarregue a página. Ligue a ignição, dê partida e faça uma escuta real: marcha lenta, subida/queda do tom, volume e ausência de ruído/clipping nas caixas conectadas. A CI **não realiza escuta humana**.
- Confira saída HDMI/alto-falantes, volume do Windows e do navegador, energia, suspensão automática e cabo do projetor. Feche aplicativos pesados.

## Roteiro cronometrado

| Tempo | Ação e fala sugerida |
| --- | --- |
| 0–10 s | Motor montado, modo **Simular**. “Este é um motor de quatro cilindros. Vamos relacionar suas peças, seu movimento e seu som.” |
| 10–25 s | Abra **Explorar peças**, busque **virabrequim**, selecione e clique **Todas as peças**. “Os pistões empurram as bielas, que fazem o virabrequim girar.” |
| 25–45 s | Clique **Montado**, abra **Ciclo em câmera lenta**. Mostre as quatro cores e, se necessário, pause. “Admissão, compressão, combustão e escape. São duas voltas do virabrequim para completar um ciclo.” |
| 45–60 s | Volte a **Simular**. `R` liga ignição; segure `E` até pegar. Acelere brevemente pelo botão ou slider, mostrando RPM e mudança do tom. “A frequência sonora acompanha a rotação.” |
| 60–78 s | Embreagem em 100%, `↑` para primeira, acelerador em cerca de 60%. Solte a embreagem gradualmente pelo slider. Aponte velocidade e marcha. Pressione `C` + `B` para parar, zere o acelerador; com `C` pressionado, `↓` volta a N. |
| 78–90 s | Solte os comandos, `R` desliga. “A simulação normal controla física e som; a câmera lenta tem outro relógio para podermos estudar o movimento.” |

Ensaie a arrancada uma vez. Se o motor apagar, use **Reiniciar bancada** e vá direto à câmera lenta; não gaste a demo procurando a configuração do áudio.

## Plano B

**Sem internet:** use o ZIP já extraído, Node já instalado, `Iniciar-EngineLab.bat` e localhost. Não execute `npm ci` na feira. Leve uma segunda cópia do ZIP e uma pasta extraída em pendrive. Sem Node instalado, o pendrive sozinho não resolve: prepare antes um segundo notebook com Node e o pacote testados.

**Sem áudio:** confira rapidamente saída HDMI, mudo da aba e volume. Se não resolver em 10 segundos, reduza o volume do aplicativo a zero, mantenha RPM/marcha/velocidade e apresente a câmera lenta, as cores dos tempos e a desmontagem. Explique que a relação entre rotação e frequência está sendo mostrada visualmente. Não reproduza áudio externo como se estivesse sincronizado à simulação.

**Problema de desempenho:** feche outros aplicativos, use somente esta aba e deixe o ciclo em 0,5×. Se WebGL não funcionar, use as capturas do artefato `validacao-windows-offline` para explicar os quatro tempos e a anatomia; informe que são capturas, não uma simulação ao vivo.

## O que a CI não comprova

Os testes Windows exercitam o ZIP extraído, o `.bat`, Node 22, controles, layout e APIs de áudio. SwiftShader e áudio automatizado não substituem a GPU, o projetor, as caixas, a latência percebida e a escuta no notebook da feira. O som é síntese aproximada e acompanha RPM/carga; não é áudio amostra a amostra travado ao virabrequim.
