<script>
    import { PAGE_ADMIN_USERS_CREATE_NAME } from "../../admin.constant";
    import adminService from "../../admin.service";
    import Alert from "$lib/dsfr/Alert.svelte";
    import Button from "$lib/dsfr/Button.svelte";
    import Input from "$lib/dsfr/Input.svelte";

    let email = $state();
    let error = $state(false);

    const createUser = () => {
        error = false;
        adminService.create(email).catch(() => (error = true));
    };
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title="{PAGE_ADMIN_USERS_CREATE_NAME} - Administration" />
{#if error}
    <Alert title="L'adresse n'est pas valide ou est déjà liée à un compte utilisateur" />
{/if}

<h1 class="fr-h2">{PAGE_ADMIN_USERS_CREATE_NAME}</h1>
<div class="input-layout">
    <Input label="Email" type="email" bind:value={email} />
</div>
<Button onclick={createUser}>Envoyer</Button>

<style>
    .input-layout {
        width: 50%;
        margin-bottom: 15px;
    }
</style>
