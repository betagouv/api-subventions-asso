<script lang="ts">
    import ResumeFormController from "./ResumeForm.controller";

    let { resume = () => {}, restart = () => {} } = $props();

    const ctrl = new ResumeFormController();
    const { fileInfos, currentView, subTitle, descState, allocatorSiret, formattedDate, filename } = ctrl;

    async function handleRestartDeposit() {
        const success = await ctrl.handleRestartDeposit();
        if (success) {
            restart();
        }
    }
</script>

<div class="fr-col-12 fr-col-lg-11">
    <h1 class="text-center fr-mb-10v">Finalisez votre dépôt de données au format SCDL</h1>

    {#if currentView !== "siretView" && currentView !== "confirmDataAdd"}
        <h2 class="fr-text--lead">{subTitle}</h2>
    {/if}

    <div class="fr-text">
        <p class="fr-mb-7v">
            Vous avez commencé un dépôt de données pour l’attribuant au SIRET n°
            <span class="fr-text--bold">{allocatorSiret}</span>
            .
            <br />
            {descState}
        </p>
    </div>

    {#if currentView !== "siretView"}
        <p>
            <strong class="fr-text--lg">Fichier déposé :</strong>
            <br />
            <span aria-hidden="true">📅</span>
            Le {formattedDate}
            <br />
            <span aria-hidden="true">📄</span>
            Fichier déposé :
            <a
                class="fr-link fr-link--download"
                href="/"
                onclick={event => {
                    event.preventDefault();
                    ctrl.generateDownloadUrl();
                }}>
                {filename}
            </a>
        </p>
    {/if}

    {#if currentView === "blockingErrors" && fileInfos}
        <p>
            Veuillez télécharger le rapport pour consulter les erreurs, corriger votre fichier, puis le déposer à
            nouveau.
            <br />
            <a
                class="fr-link fr-link--download"
                href="/"
                onclick={event => {
                    event.preventDefault();
                    ctrl.downloadErrorFile();
                }}>
                Télécharger le rapport d'erreurs
            </a>
        </p>
    {/if}

    <div>
        <button onclick={resume} class="fr-btn fr-mr-3v" type="button">Reprendre mon dépôt</button>

        <button onclick={handleRestartDeposit} class="fr-btn fr-btn--secondary fr-mr-3v" type="button">
            Commencer un nouveau dépôt
        </button>
    </div>
</div>
