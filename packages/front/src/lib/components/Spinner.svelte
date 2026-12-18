<script lang="ts">
    import logo from "$lib/assets/images/logo-beta.png";
    interface Props {
        description?: string;
    }

    let { description = "" }: Props = $props();
</script>

<div class="spinner-container" role="status">
    <p>{description}</p>
    <img src={logo} class="spinner" alt={description ? "" : "Chargement en cours"} />
</div>

<style>
    @keyframes spinner {
        to {
            transform: rotate(360deg);
        }
    }
    .spinner {
        width: 70px;
        animation: spinner 1.8s ease infinite;
    }
    /* @CLAUDE: to target people sensitive to motion (vestibular disorders, migraines, etc */
    @media (prefers-reduced-motion: reduce) {
        .spinner {
            animation-duration: 6s;
        }
    }
    .spinner-container {
        display: flex;
        justify-content: space-around;
        flex-direction: column;
        align-items: center;
    }
</style>
