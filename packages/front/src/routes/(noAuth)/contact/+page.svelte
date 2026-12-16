<script>
    import { getContext } from "svelte";
    import TargetBlankLink from "$lib/components/TargetBlankLink.svelte";

    const { getContact } = getContext("app");
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title="Contactez-nous" />
<h1>Contactez-nous</h1>

<p>
    Pour nous contacter, vous pouvez envoyer un message à l'adresse
    <TargetBlankLink href="mailto:{getContact()}" title="{getContact()} - nouvelle fenêtre">
        {getContact()}
    </TargetBlankLink>
    .
</p>
