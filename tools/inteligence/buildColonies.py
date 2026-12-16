"""Build the simplified classroom map from Newberry Library's Atlas of
Historical County Boundaries, US_AtlasHCB_Counties_Gen01. Pass the extracted
.shp path. Dependencies: pyshp, shapely 2, pyproj.
"""
import collections
import json
from pathlib import Path
import sys

from pyproj import Transformer
import shapefile
import shapely as sh
from shapely.geometry import shape


def polygons(geometry):
    if geometry.geom_type == 'Polygon':
        if geometry.area > .004:
            yield geometry
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from polygons(part)


def build(filename):
    counties = collections.defaultdict(list)
    with shapefile.Reader(filename, encoding='latin1') as reader:
        for row in reader.iterRecords():
            if row.START_N <= 17750419 <= row.END_N:
                geo = shape(reader.shape(row.oid).__geo_interface__)
                counties[row.STATE_TERR.removesuffix(' Colony')].append(sh.make_valid(geo))
    colonies = {name: sh.union_all(parts) for name, parts in counties.items()}
    if len(colonies) != 13:
        raise ValueError('Expected thirteen colonies')
    # For coloring, show each contested area just once. Leave out the
    # detached western Connecticut claim and use Pennsylvania at the overlap.
    colonies['Connecticut'] = max(polygons(colonies['Connecticut']), key=lambda p: p.area)
    colonies['Virginia'] = colonies['Virginia'].difference(colonies['Pennsylvania'])
    proj = Transformer.from_crs('EPSG:4326',
        '+proj=lcc +lat_1=33 +lat_2=45 +lat_0=39 +lon_0=-78 +datum=WGS84', always_xy=True)

    def xy(lon, lat):
        x, y = proj.transform(lon, lat)
        return [round(535 + x * .00049, 1), round(565 - y * .00049, 1)]

    return {k: [[xy(x, y) for x, y in p.exterior.coords[:-1]] for p in polygons(v)]
            for k, v in colonies.items()}


if __name__ == '__main__':
    Path(__file__).with_name('colonies.json').write_text(
        json.dumps(build(sys.argv[1]), separators=(',', ':')), encoding='utf-8')
