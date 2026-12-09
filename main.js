'use strict';

const { argv } = require('puerts');
const { AnimMontage, GameplayStatics, KismetSystemLibrary } = require('ue');

const settings = {
    // Add exact object paths from the log to preload verified assets.
    dodgePaths: [],
    vaultPaths: [],
    matchNames: true,
    logMontages: false,
};

const dodge = { BlendIn: 0.045, BlendOut: 0.075 };
const vault = { BlendIn: 0.070, BlendOut: 0.105 };
const configured = new Map([
    ...settings.dodgePaths.map(path => [path, dodge]),
    ...settings.vaultPaths.map(path => [path, vault]),
]);
const patched = new Map();
const logged = new Set();
const log = message => console.log(`[PBZAnimationTransitions] ${message}`);
const isValid = object => KismetSystemLibrary.IsValid(object);
let animInstance;

function classify(name) {
    const label = name.replace(/([a-z0-9])([A-Z])/g, '$1_$2');
    if (/(?:^|_)(?:attack|counter|hit|finisher|reaction|stop|start|cancel)(?:_|$)/i.test(label)) {
        return undefined;
    }
    if (/(?:^|_)(?:dodge|evade)(?:_|\d|$)/i.test(label)) return dodge;
    if (/(?:^|_)(?:vault|mantle|climb_?over)(?:_|\d|$)/i.test(label)) return vault;
    return undefined;
}

function restore(montage, changes) {
    if (!isValid(montage)) return;
    for (const { field, original, applied } of changes) {
        const blend = montage[field];
        if (Math.abs(blend.BlendTime - applied) < 0.00001) blend.BlendTime = original;
    }
}

function applyBlend(montage, path, preset) {
    if (isValid(patched.get(path)?.montage)) return;
    const maxBlend = montage.GetPlayLength() * 0.2;
    const changes = [];
    try {
        for (const [field, minimum] of Object.entries(preset)) {
            const blend = montage[field];
            const original = blend.BlendTime;
            const applied = Math.min(minimum, maxBlend);
            if (!Number.isFinite(original) || !(original < applied)) continue;
            if (field === 'BlendOut' && !montage.bEnableAutoBlendOut) continue;
            changes.push({ field, original, applied });
            blend.BlendTime = applied;
            if (!(Math.abs(montage[field].BlendTime - applied) < 0.00001)) {
                throw new Error(`could not write ${field}`);
            }
        }
        patched.set(path, { montage, changes });
        if (changes.length) log(`updated ${path}`);
    } catch (error) {
        restore(montage, changes);
        throw error;
    }
}

function onMontageStarted(montage) {
    if (!isValid(montage)) return;
    try {
        const path = KismetSystemLibrary.GetPathName(montage);
        if (settings.logMontages && logged.size < 80 && !logged.has(path)) {
            logged.add(path);
            log(`observed ${path}`);
        }
        if (!path.startsWith('/Game/') || montage.IsDynamicMontage()) return;
        const preset = configured.get(path) || (settings.matchNames && classify(montage.GetName()));
        if (preset) applyBlend(montage, path, preset);
    } catch (error) {
        log(String(error));
    }
}

function updatePlayer() {
    const game = argv.getByName('GameInstance');
    const player = isValid(game) ? GameplayStatics.GetPlayerCharacter(game, 0) : undefined;
    const next = isValid(player) ? player.Mesh?.GetAnimInstance() : undefined;
    if (next === animInstance) return;
    if (isValid(animInstance)) animInstance.OnMontageStarted.Remove(onMontageStarted);
    animInstance = undefined;
    if (isValid(next)) {
        next.OnMontageStarted.Add(onMontageStarted);
        animInstance = next;
    }
}

for (const [path, preset] of configured) {
    try {
        const montage = path.startsWith('/Game/') ? AnimMontage.Load(path) : undefined;
        if (!isValid(montage) || montage.IsDynamicMontage()) throw new Error('invalid Montage');
        applyBlend(montage, path, preset);
    } catch (error) {
        log(`${path}: ${error}`);
    }
}

const timer = setInterval(() => {
    try {
        updatePlayer();
    } catch (error) {
        clearInterval(timer);
        log(`could not monitor player: ${error}`);
    }
}, 500);

exports.stop = function stop() {
    clearInterval(timer);
    try {
        if (isValid(animInstance)) animInstance.OnMontageStarted.Remove(onMontageStarted);
    } finally {
        animInstance = undefined;
        for (const { montage, changes } of patched.values()) {
            try {
                restore(montage, changes);
            } catch (error) {
                log(`could not restore blend settings: ${error}`);
            }
        }
        patched.clear();
        logged.clear();
    }
};
