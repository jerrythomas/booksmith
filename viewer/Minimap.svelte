<script>
	/**
	 * The scenes of an emaki story as a strip of links: a thumbnail of the background when the
	 * scene has one, and its title. Plain links, so the minimap works without JavaScript; the
	 * story's navigation (emaki.js) turns them into glides along the track.
	 */
	let { scenes = [], current = null } = $props()
</script>

{#if scenes.length > 0}
	<nav aria-label="Scenes" class="emaki-minimap" data-chrome>
		<ol>
			{#each scenes as scene (scene.id)}
				<li>
					<a href="#{scene.id}" aria-current={scene.id === current ? 'step' : undefined}>
						{#if scene.thumb}
							<img src={scene.thumb} alt="" loading="lazy" />
						{/if}
						<span>{scene.title}</span>
					</a>
				</li>
			{/each}
		</ol>
	</nav>
{/if}
