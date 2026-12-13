/* Pipe adapter for the pinned ufbx library. No paths or third-party scripts are evaluated. */
#include "ufbx.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

static size_t vertex_total, face_total, corner_total;

static void fail(const char *message)
{
    fputs(message, stderr);
    exit(1);
}

static void put_bytes(const void *data, size_t size)
{
    if (fwrite(data, 1, size, stdout) != size) fail("Output failed");
}

static void put_u32(size_t number)
{
    uint32_t n = (uint32_t)number;
    put_bytes(&n, sizeof(n));
}

static void block(const ufbx_matrix *world, ufbx_vec3_list vertices, size_t faces, size_t corners)
{
    if (vertices.count > 200000 - vertex_total || faces > 200000 - face_total ||
        corners > 600000 - corner_total) fail("Geometry limit exceeded");
    vertex_total += vertices.count;
    face_total += faces;
    corner_total += corners;
    put_u32(vertices.count);
    put_u32(faces);
    for (size_t i = 0; i < vertices.count; i++) {
        ufbx_vec3 p = ufbx_transform_position(world, vertices.data[i]);
        double xyz[] = { p.x, p.y, p.z };
        if (!isfinite(p.x) || !isfinite(p.y) || !isfinite(p.z)) fail("Invalid FBX coordinate");
        put_bytes(xyz, sizeof(xyz));
    }
}

static void mesh_block(const ufbx_matrix *world, const ufbx_mesh *mesh)
{
    if (mesh->faces.count == 0) return;
    block(world, mesh->vertices, mesh->faces.count, mesh->num_indices);
    for (size_t i = 0; i < mesh->faces.count; i++) {
        ufbx_face f = mesh->faces.data[i];
        put_u32(f.num_indices);
        for (size_t j = 0; j < f.num_indices; j++)
            put_u32(mesh->vertex_indices.data[f.index_begin + j]);
    }
}

static void line_block(const ufbx_matrix *world, const ufbx_line_curve *line)
{
    size_t edges = 0;
    for (size_t i = 0; i < line->segments.count; i++) {
        size_t n = line->segments.data[i].num_indices;
        if (n > 1) edges += n - 1;
    }
    if (!edges) return;
    block(world, line->control_points, edges, edges * 2);
    for (size_t i = 0; i < line->segments.count; i++) {
        ufbx_line_segment segment = line->segments.data[i];
        for (size_t j = 1; j < segment.num_indices; j++) {
            size_t end = segment.index_begin + j;
            put_u32(2);
            put_u32(line->point_indices.data[end - 1]);
            put_u32(line->point_indices.data[end]);
        }
    }
}

int main(void)
{
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    const uint32_t one = 1;
    if (*(const unsigned char *)&one != 1 || sizeof(double) != 8) fail("Unsupported host representation");
    uint32_t size;
    if (fread(&size, sizeof(size), 1, stdin) != 1 || !size || size > 32u * 1024 * 1024)
        fail("Invalid input size");
    char *data = (char *)malloc(size);
    if (!data || fread(data, 1, size, stdin) != size) fail("Incomplete input");
    ufbx_load_opts opts = {0};
    opts.file_format = UFBX_FILE_FORMAT_FBX;
    opts.target_axes = ufbx_axes_left_handed_y_up;
    opts.target_unit_meters = 1.0;
    opts.ignore_animation = true;
    opts.ignore_embedded = true;
    opts.temp_allocator.memory_limit = 192u * 1024 * 1024;
    opts.result_allocator.memory_limit = 192u * 1024 * 1024;
    opts.node_depth_limit = 128;
    /* An absent UV/normal on a loose edge is valid for this reader. Missing
       point references instead reach the checked Python decoder as NO_INDEX. */
    opts.index_error_handling = UFBX_INDEX_ERROR_HANDLING_NO_INDEX;
    ufbx_error error;
    ufbx_scene *scene = ufbx_load_memory(data, size, &opts, &error);
    free(data);
    if (!scene) {
        fprintf(stderr, "ufbx: %.*s", (int)error.description.length, error.description.data);
        return 1;
    }
    put_bytes("TDM1", 4);
    for (size_t i = 0; i < scene->nodes.count; i++) {
        const ufbx_node *node = scene->nodes.data[i];
        for (size_t j = 0; j < node->all_attribs.count; j++) {
            const ufbx_element *e = node->all_attribs.data[j];
            if (e->type == UFBX_ELEMENT_MESH) mesh_block(&node->geometry_to_world, ufbx_as_mesh(e));
            if (e->type == UFBX_ELEMENT_LINE_CURVE) line_block(&node->geometry_to_world, ufbx_as_line_curve(e));
        }
    }
    put_u32(0);
    put_u32(0);
    ufbx_free_scene(scene);
    return fflush(stdout) == 0 ? 0 : 1;
}
