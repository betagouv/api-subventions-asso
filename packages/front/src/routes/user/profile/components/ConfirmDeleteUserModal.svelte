<script>
    import { action } from "$lib/store/modal.store";

    import Alert from "$lib/dsfr/Alert.svelte";
    import ModalContent from "$lib/dsfr/ModalContent.svelte";
    import ModalFooter from "$lib/dsfr/ModalFooter.svelte";

    let temporyDisabled = $state(true);

    setTimeout(() => (temporyDisabled = false), 1000);
</script>

<ModalContent title="Souhaitez-vous vraiment supprimer votre compte ?">
    <Alert role="none">
        Cette action est définitive, pour réutiliser Data.Subvention, vous devrez créer un nouveau compte.
    </Alert>
</ModalContent>
<ModalFooter
    disableConfirm={temporyDisabled}
    confirmLabel="Je confirme la suppression de mon compte"
    confirmAction={$action} />
