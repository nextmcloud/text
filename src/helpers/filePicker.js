/**
 * SPDX-FileCopyrightText: 2019 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { getFilePickerBuilder } from '@nextcloud/dialogs'
import { t } from '@nextcloud/l10n'

const ROW_SELECTOR = '.file-picker__row'

/**
 * In single select mode the file picker ignores clicks on other files as long
 * as one file is selected. While the picker is open, deselect the current
 * file first and then replay the click so the selection switches directly.
 *
 * @param {{ pendingName: string|null }} state Name of the file being switched
 *   to, so the button can keep showing it while nothing is selected
 * @return {Function} Stops the behavior
 */
const enableDirectSelectionSwitch = (state) => {
	let replaying = false

	const switchSelection = (event, row) => {
		const selected = row
			.closest('tbody')
			?.querySelector(`${ROW_SELECTOR}[aria-selected="true"]`)
		if (replaying || !selected || selected === row) {
			return
		}

		event.preventDefault()
		event.stopPropagation()
		replaying = true
		state.pendingName = row.dataset.filename ?? null
		selected.click()
		// let the picker re-render so the other rows become pickable again
		setTimeout(() => {
			row.click()
			replaying = false
			state.pendingName = null
		})
	}

	const onClick = (event) => {
		const row = event.target?.closest?.(ROW_SELECTOR)
		if (row) {
			switchSelection(event, row)
		}
	}

	const onKeydown = (event) => {
		const row = event.target?.closest?.(ROW_SELECTOR)
		if (row && event.key === 'Enter') {
			switchSelection(event, row)
		}
	}

	document.addEventListener('click', onClick, true)
	document.addEventListener('keydown', onKeydown, true)
	return () => {
		document.removeEventListener('click', onClick, true)
		document.removeEventListener('keydown', onKeydown, true)
	}
}

/**
 * Let the user pick a single file to be inserted as attachment.
 *
 * @param {string} startPath Folder the picker opens in
 * @return {Promise<string>} Path of the picked file
 */
export const pickAttachmentFile = async (startPath) => {
	const state = { pendingName: null }
	const stopSwitching = enableDirectSelectionSwitch(state)
	try {
		return await getFilePickerBuilder(t('text', 'Insert an attachment'))
			.startAt(startPath)
			.allowDirectories(false)
			.setMultiSelect(false)
			.setButtonFactory((nodes) => {
				const node = nodes?.[0]
				const name
					= node?.attributes?.displayName
						|| node?.basename
						|| state.pendingName
				return [
					{
						callback: () => {},
						variant: 'primary',
						label: name
							? t('text', 'Choose {file}', { file: name })
							: t('text', 'Choose'),
						disabled: !name,
					},
				]
			})
			.build()
			.pick()
	} finally {
		stopSwitching()
	}
}

export const buildFilePicker = (startPath) => {
	return getFilePickerBuilder(t('text', 'Select file or folder to link to'))
		.startAt(startPath)
		.allowDirectories(true)
		.setMultiSelect(false)
		.setButtonFactory((nodes, path) => {
			const buttons = []
			const node = nodes?.[0]?.attributes?.displayName || nodes?.[0]?.basename
			const isRoot = nodes?.[0]?.root === nodes?.[0]?.attributes?.filename
			let label = t('text', 'Choose')

			if (nodes.length === 1 && !isRoot) {
				label = t('text', 'Choose {file}', { file: node })
			}

			buttons.push({
				callback: () => {},
				variant: 'primary',
				label,
				disabled: isRoot,
			})

			return buttons
		})
		.build()
}
