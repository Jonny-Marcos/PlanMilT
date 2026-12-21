# PlanMilT 2.0

[![PHP 8.3+](https://img.shields.io/badge/PHP-8.3%2B-777BB4?style=for-the-badge&logo=php&logoColor=white)](https://www.php.net/)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Apache](https://img.shields.io/badge/Apache-D22128?style=for-the-badge&logo=apache&logoColor=white)](https://httpd.apache.org/)

[Português](#português) | [English](#english)

## Português

O **PlanMilT** é uma aplicação web para apoiar o planejamento de operações militares no nível tático. Foi desenvolvido pelo Capitão de Comunicações Barbosa Oliveira durante o Curso de Aperfeiçoamento de Oficiais da Escola de Aperfeiçoamento de Oficiais, em 2024, com o objetivo de apoiar o ensino do planejamento tático.

Com um mapa interativo, é possível desenhar, medir distâncias e áreas, organizar camadas e ícones, editar textos e importar ou exportar arquivos KMZ.

### Destaques da versão 2.0

- 📡 **Predição de enlace e cobertura:** analise enlaces de rádio e visada ótica com dados de elevação.
- 💾 **Salvamento local:** recupere o último rascunho do mapa e a sequência de tarefas em edição no mesmo navegador.
- 📴 **Trabalho offline:** prepare pacotes de mapas e elevação enquanto conectado para continuar trabalhando sem internet.
- 🌤️ **Previsão do tempo:** consulte as condições estimadas e a previsão para o centro do mapa.
- 🎖️ **Simbologia militar:** crie e personalize ícones, selecione símbolos e desenhe gráficos táticos.
- 🗺️ **Visualização 3D:** explore o relevo com desenhos e coberturas visíveis no mapa.
- 📋 **Planejamento por tarefas:** organize sequências para apoiar análises e sugestões de planejamento.
- 🧰 **Mais ferramentas:** adicione camadas WMS, crie temas georreferenciados e imprima mapas em escala.

### Instalação

1. Copie ou clone o repositório completo para um servidor WAMP/LAMP com Apache e PHP 8.3 ou superior.
2. Habilite as extensões PHP `pdo_sqlite`, `curl` e zlib, o módulo Apache `mod_rewrite` e as diretivas necessárias dos arquivos `.htaccess`.
3. Permita ao usuário do Apache ler a aplicação e gravar no banco SQLite `bd.db`, em seu diretório e em `SRTM3/`. Não conceda escrita em todo o projeto.
4. Abra a aplicação pelo endereço configurado e acesse `admin.php` para administrar a instalação. Em uma instalação com a senha inicial `12345678`, altere-a no painel.

O banco existente é preservado e atualizado por migrações na primeira conexão. **Faça um backup consistente do SQLite antes de atualizar** e mantenha cópias de segurança dos dados necessários. Em instalações em subdiretório que antes usavam os endpoints da raiz, salvar e carregar passam a usar o banco configurado para a própria instalação; dados antigos não são copiados automaticamente. Consulte a [referência detalhada](REFERENCE.md) antes de atualizar.

O GitHub Pages não é suportado: a aplicação precisa de PHP e SQLite no servidor.

### Cuidados importantes

- O salvamento no navegador não substitui o salvamento no servidor nem backups: dados locais podem ser apagados ou removidos pelo navegador e ficam acessíveis no mesmo perfil.
- O modo offline requer um primeiro acesso completo e a preparação prévia dos pacotes. O Service Worker requer HTTPS ou `localhost`; algumas funções continuam dependendo da rede.
- Predições de rádio, visada e meteorologia são estimativas e não substituem validação no terreno ou fontes oficiais.
- A previsão envia as coordenadas do centro do mapa à [Open-Meteo](https://open-meteo.com/). Mapas, elevação e outros serviços externos também podem receber informações de localização e possuem seus próprios termos e licenças.
- Proteja o acesso ao servidor e ao perfil do navegador; confirme que o Apache bloqueia o banco e seus arquivos auxiliares via HTTP. Armazenamento local, por si só, não garante confidencialidade.

Consulte a [referência detalhada](REFERENCE.md) para configuração, funcionamento, limitações e orientações de segurança.

### Código aberto e licença

O código-fonte do projeto é aberto. O código próprio do PlanMilT está disponível sob a [licença MIT](LICENSE): pode ser usado, copiado e modificado para criar novos projetos, inclusive comerciais, ou treinar sistemas de IA, mantendo o aviso de direitos autorais e a licença conforme exigido.

Bibliotecas, símbolos, mapas e dados de terceiros têm licenças e termos próprios, que devem ser respeitados separadamente.

### Créditos

- [Portal de Simbologia Militar do Exército Brasileiro](https://simbologia.eb.mil.br/), pela simbologia e pelo catálogo adaptados; consulte a [licença do Portal](js/library/planmilt-symbols/LICENSE-SIMBOLOGIA.txt) e a [biblioteca PlanMilT Symbols](js/library/planmilt-symbols/README.md).
- [Leaflet](https://leafletjs.com/) e seus plugins, incluindo Leaflet Draw e ferramentas de busca, medição e impressão.
- [MilSymbols](https://github.com/spatialillusions/milsymbol) e [@zaes/tactical-graphics](https://github.com/zaes-code/tactical-graphics), usados na simbologia e nos gráficos táticos.
- [Turf.js](https://turfjs.org/), [Chart.js](https://www.chartjs.org/), [SweetAlert2](https://sweetalert2.github.io/), [TinyMCE](https://www.tiny.cloud/), [Fabric.js](https://fabricjs.com/), [JSZip](https://stuk.github.io/jszip/), [html2canvas](https://html2canvas.hertzen.com/), [jQuery](https://jquery.com/), [Proj4js](https://proj4js.org/) e [Font Awesome](https://fontawesome.com/).
- Provedores de mapas, elevação e meteorologia, incluindo [OpenStreetMap](https://www.openstreetmap.org/copyright), [OpenTopoMap](https://opentopomap.org/), [EOX](https://cloudless.eox.at/), [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) e [Open-Meteo](https://open-meteo.com/). Consulte as atribuições exibidas e os termos de cada serviço; a opção Sentinel-2 da EOX e a API gratuita da Open-Meteo têm restrições de uso comercial.

Os avisos de licença acompanham os respectivos componentes distribuídos com o projeto.

### Contribuições

Contribuições são bem-vindas por meio de issues e pull requests. Consulte as [diretrizes de contribuição](CONTRIBUTING.md) e a [política de segurança](SECURITY.md).

---

## English

**PlanMilT** is an open-source web application that supports tactical-level military planning. It was developed by Communications Captain Barbosa Oliveira during the Officer Improvement Course at the Escola de Aperfeiçoamento de Oficiais, to support tactical planning education.

Its interactive map supports drawings, distance and area measurements, layers and icons, text editing, and KMZ import and export.

### Version 2.0 highlights

- 📡 **Radio links and coverage:** analyze radio links and optical line of sight using elevation data.
- 💾 **Local saving:** restore the last map draft and task sequence in the same browser.
- 📴 **Offline work:** prepare map and elevation packages while online for later use without internet.
- 🌤️ **Weather forecast:** view estimated conditions and forecasts for the map center.
- 🎖️ **Military symbology:** create and customize icons, select symbols, and draw tactical graphics.
- 🗺️ **3D view:** explore terrain with visible map drawings and coverage overlays.
- 📋 **Task-based planning:** organize sequences to support analysis and planning suggestions.
- 🧰 **More tools:** add WMS layers, create georeferenced themes, and print maps to scale.

### Installation

1. Copy or clone the complete repository to a WAMP/LAMP server with Apache and PHP 8.3 or later.
2. Enable the PHP extensions `pdo_sqlite`, `curl`, and zlib, Apache's `mod_rewrite`, and the required `.htaccess` directives.
3. Allow the Apache user to read the application and write to the SQLite database `bd.db`, its containing directory, and `SRTM3/`. Do not grant write access to the entire project.
4. Open the configured application address and use `admin.php` to administer the installation. If the initial password is `12345678`, change it in the panel.

The existing database is preserved and updated by migrations on the first connection. **Make a consistent SQLite backup before upgrading** and keep backups of necessary data. Subdirectory installations that previously used root endpoints now save and load from the database configured for the installation; existing data is not copied automatically. See the [detailed reference](REFERENCE.md) before upgrading.

GitHub Pages is not supported: the application requires PHP and SQLite on the server.

### Important considerations

- Browser storage is not a substitute for server saving or backups: local data may be cleared or evicted and is accessible to users of the same browser profile.
- Offline mode requires a complete initial visit and packages prepared in advance. The Service Worker requires HTTPS or `localhost`; some features still require a network connection.
- Radio, line-of-sight, and weather predictions are estimates and do not replace field validation or official sources.
- Weather requests send the map center coordinates to [Open-Meteo](https://open-meteo.com/). Maps, elevation, and other external services may also receive location information and have their own terms and licenses.
- Protect access to the server and browser profile; verify Apache blocks HTTP access to the database and its auxiliary files. Local storage alone does not guarantee confidentiality.

See the [detailed reference](REFERENCE.md) for configuration, operation, limitations, and security guidance.

### Open source and license

The project source code is open. PlanMilT's own code is available under the [MIT license](LICENSE): it may be used, copied, and modified to create new projects, including commercial projects, or to train AI systems, provided the copyright and license notices are retained as required.

Third-party libraries, symbols, maps, and data have their own licenses and terms, which must be respected separately.

### Credits

- The [Brazilian Army Military Symbology Portal](https://simbologia.eb.mil.br/) for the adapted symbols and catalog; see the [Portal license](js/library/planmilt-symbols/LICENSE-SIMBOLOGIA.txt) and the [PlanMilT Symbols library](js/library/planmilt-symbols/README.md).
- [Leaflet](https://leafletjs.com/) and its plugins, including Leaflet Draw and search, measurement, and printing tools.
- [MilSymbols](https://github.com/spatialillusions/milsymbol) and [@zaes/tactical-graphics](https://github.com/zaes-code/tactical-graphics), used for symbology and tactical graphics.
- [Turf.js](https://turfjs.org/), [Chart.js](https://www.chartjs.org/), [SweetAlert2](https://sweetalert2.github.io/), [TinyMCE](https://www.tiny.cloud/), [Fabric.js](https://fabricjs.com/), [JSZip](https://stuk.github.io/jszip/), [html2canvas](https://html2canvas.hertzen.com/), [jQuery](https://jquery.com/), [Proj4js](https://proj4js.org/), and [Font Awesome](https://fontawesome.com/).
- Map, elevation, and weather providers, including [OpenStreetMap](https://www.openstreetmap.org/copyright), [OpenTopoMap](https://opentopomap.org/), [EOX](https://cloudless.eox.at/), [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), and [Open-Meteo](https://open-meteo.com/). Check the displayed attributions and each service's terms; EOX's Sentinel-2 option and the free Open-Meteo API have commercial-use restrictions.

License notices are provided with the respective components distributed with the project.

### Contributions

Contributions through issues and pull requests are welcome. See the [contribution guidelines](CONTRIBUTING.md) and [security policy](SECURITY.md).

© 2024–2026 João Marcos Barbosa Oliveira
