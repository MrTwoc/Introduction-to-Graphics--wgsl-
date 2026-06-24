// ===== SVO 构建模块 =====
// 稀疏体素八叉树（Sparse Voxel Octree）构建器
// 专为门格海绵设计，使用 27 叉树（3×3×3 细分）

(function() {
    'use strict';

    // ----- SVO 节点类 -----
    function SVONode() {
        this.childMask = 0;    // 27 位掩码：哪些子节点存在
        this.children = [];    // 子节点数组（只存存在的子节点）
        this.isLeaf = false;   // 是否是叶节点
    }

    // ----- 辅助函数 -----
    function childIndex(dx, dy, dz) {
        return dx + dy * 3 + dz * 9;
    }

    function hasChild(mask, index) {
        return (mask & (1 << index)) !== 0;
    }

    // ----- 门格海绵判断 -----
    function isMengerSponge(x, y, z, iterations) {
        var cx = x, cy = y, cz = z;
        for (var i = 0; i < iterations; i++) {
            var lx = cx % 3, ly = cy % 3, lz = cz % 3;
            var mid = 0;
            if (lx == 1) mid++;
            if (ly == 1) mid++;
            if (lz == 1) mid++;
            if (mid >= 2) return false;
            cx = Math.floor(cx / 3);
            cy = Math.floor(cy / 3);
            cz = Math.floor(cz / 3);
        }
        return true;
    }

    // ----- 递归构建 SVO -----
    function buildSVO(x, y, z, size, maxIter, depth) {
        // 到达最深层：检查这个体素是否属于门格海绵
        if (depth >= maxIter) {
            if (isMengerSponge(x, y, z, maxIter)) {
                var leaf = new SVONode();
                leaf.isLeaf = true;
                return leaf;
            }
            return null;
        }

        // 分成 3×3×3 = 27 个子区域
        var node = new SVONode();
        var childSize = Math.floor(size / 3);

        for (var dz = 0; dz < 3; dz++) {
            for (var dy = 0; dy < 3; dy++) {
                for (var dx = 0; dx < 3; dx++) {
                    var cx = x + dx * childSize;
                    var cy = y + dy * childSize;
                    var cz = z + dz * childSize;

                    var child = buildSVO(cx, cy, cz, childSize, maxIter, depth + 1);

                    if (child !== null) {
                        var idx = childIndex(dx, dy, dz);
                        node.childMask |= (1 << idx);
                        node.children.push(child);
                    }
                }
            }
        }

        return node.children.length > 0 ? node : null;
    }

    // ----- 收集体素位置 -----
    function collectVoxels(node, x, y, z, size, positions) {
        if (!node) return;

        if (node.isLeaf) {
            positions.push(x, y, z);
            return;
        }

        var childSize = Math.floor(size / 3);
        var childIdx = 0;

        for (var dz = 0; dz < 3; dz++) {
            for (var dy = 0; dy < 3; dy++) {
                for (var dx = 0; dx < 3; dx++) {
                    var bitIndex = childIndex(dx, dy, dz);
                    if (hasChild(node.childMask, bitIndex)) {
                        collectVoxels(
                            node.children[childIdx],
                            x + dx * childSize,
                            y + dy * childSize,
                            z + dz * childSize,
                            childSize,
                            positions
                        );
                        childIdx++;
                    }
                }
            }
        }
    }

    // ----- 统计节点数 -----
    function countNodes(node) {
        if (!node) return 0;
        var count = 1;
        for (var i = 0; i < node.children.length; i++) {
            count += countNodes(node.children[i]);
        }
        return count;
    }

    // ----- 按层级统计节点数 -----
    function countNodesByLevel(node, depth, counts) {
        if (!node) return;
        counts[depth] = (counts[depth] || 0) + 1;
        for (var i = 0; i < node.children.length; i++) {
            countNodesByLevel(node.children[i], depth + 1, counts);
        }
    }

    // 导出到全局
    window.SVOBuilder = {
        buildSVO: buildSVO,
        collectVoxels: collectVoxels,
        countNodes: countNodes,
        countNodesByLevel: countNodesByLevel,
        isMengerSponge: isMengerSponge
    };

})();